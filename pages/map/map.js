const app = getApp();
const { callFunction } = require('../../utils/cloud');
const { getPriceColor, calcDistance } = require('../../utils/helpers');

// 图钉查表：预定义价格阈值和对应图标
const PIN_TABLE = [
  [3, '/images/markers/pin-p3.png'],
  [4, '/images/markers/pin-p4.png'],
  [5, '/images/markers/pin-p5.png'],
  [6, '/images/markers/pin-p6.png'],
  [7, '/images/markers/pin-p7.png'],
  [8, '/images/markers/pin-p8.png'],
  [10, '/images/markers/pin-p10.png'],
  [12, '/images/markers/pin-p12.png'],
  [Infinity, '/images/markers/pin-p15.png']
];

Page({
  data: {
    latitude: 23.1291,
    longitude: 113.2644,
    scale: 14,
    markers: [],
    ranking: [],
    selectedParking: null,
    showDetail: false,
    userVote: null,
    nearbyLots: [],
    loading: false
  },

  // ========== 生命周期 ==========

  onLoad() {
    // 并行加载：排行榜 + 附近停车场（两个独立的云函数调用）
    Promise.all([
      this.loadRanking(),
      this.loadNearbyParking()
    ]);
    this.loginUser();
  },

  onReady() {
    // 复用 map context，避免每次 regionchange 重复创建
    this._mapCtx = wx.createMapContext('parkingMap');
  },

  // ========== 数据加载 ==========

  async loadRanking() {
    try {
      const res = await callFunction('getRanking', { limit: 5 });
      if (res && res.success) {
        this.setData({ ranking: res.data });
      }
    } catch (e) {
      console.error('[carmap] loadRanking 异常:', e.message || e);
    }
  },

  async loadNearbyParking() {
    if (this.data.loading) return;

    // 防重复：记录本次请求坐标，避免并发时重复请求
    const { latitude, longitude } = this.data;
    const reqKey = `${latitude.toFixed(4)},${longitude.toFixed(4)}`;
    if (this._pendingReq === reqKey) return;
    this._pendingReq = reqKey;

    // 批量更新：loading 状态和后续数据分两次 setData，减少渲染次数
    this.setData({ loading: true });

    try {
      const res = await callFunction('searchParking', {
        latitude, longitude, radius: 5, max_hourly_rate: 10
      });

      // 检查是否仍然是最新请求（防止旧请求覆盖新数据）
      if (this._pendingReq !== reqKey) return;

      if (res && res.success && res.data) {
        const lots = res.data;
        const markers = this.buildMarkers(lots);
        // 诊断：打印前 5 个停车场的坐标，验证数据正确性
        console.log('[carmap] 前5条数据样本:',
          lots.slice(0, 5).map(l => ({
            name: l.name, area: l.area,
            lat: l.lat, lng: l.lng,
            _id: l._id
          }))
        );
        this.setData({
          nearbyLots: lots,
          markers,
          loading: false
        });
        // 建立 O(1) 索引，加速 onMarkerTap 查找
        this._lotMap = {};
        lots.forEach(l => { this._lotMap[l._id] = l; });
      } else {
        this.setData({ loading: false });
      }
    } catch (e) {
      console.error('[carmap] loadNearbyParking 异常:', e.message || e);
      this.setData({ loading: false });
    }
  },

  // ========== 标记生成 ==========

  getPinIcon(rate) {
    if (rate == null) return '/images/markers/pin-q.png';
    for (const [threshold, icon] of PIN_TABLE) {
      if (rate <= threshold) return icon;
    }
    return '/images/markers/pin-p15.png';
  },

  buildMarkers(parkingLots) {
    return parkingLots.map((p, i) => ({
      id: i,
      _dbId: p._id,
      latitude: p.lat,
      longitude: p.lng,
      width: 34,
      height: 39,
      iconPath: this.getPinIcon(p.hourly_rate),
      anchor: { x: 0.5, y: 0.9 }
    }));
  },

  // ========== 地图交互 ==========

  onMarkerTap(e) {
    // 防双击
    if (this._detailOpening) return;
    this._detailOpening = true;

    const markerId = e.detail.markerId;
    const marker = this.data.markers[markerId];
    if (!marker) { this._detailOpening = false; return; }

    const lot = this._lotMap[marker._dbId];
    if (!lot) { this._detailOpening = false; return; }

    // 即时触觉反馈（10ms 轻振动，让点击有"确认感"）
    wx.vibrateShort({ type: 'light' });

    // 只传展示需要的字段，减少 setData 序列化开销
    this.setData({
      selectedParking: {
        _id: lot._id,
        name: lot.name,
        area: lot.area,
        charge_type: lot.charge_type,
        hourly_rate: lot.hourly_rate,
        daily_cap: lot.daily_cap,
        capacity: lot.capacity,
        day_fee_text: lot.day_fee_text,
        has_public_toilets: lot.has_public_toilets,
        ev_fast_chargers: lot.ev_fast_chargers,
        ev_slow_chargers: lot.ev_slow_chargers,
        address: lot.address,
        up_votes: lot.up_votes,
        down_votes: lot.down_votes
      },
      showDetail: true,
      userVote: null
    });

    // 动画结束后允许再次点击
    setTimeout(() => { this._detailOpening = false; }, 250);
  },

  onRegionChange(e) {
    if (e.type !== 'end') return;

    // 防抖：800ms 内连续拖动只发一次请求
    if (this._regionTimer) clearTimeout(this._regionTimer);
    this._regionTimer = setTimeout(() => {
      this._mapCtx.getCenterLocation({
        success: (res) => {
          const { latitude, longitude } = res;
          // 距离阈值：移动超过 1km 才重新搜索
          if (this._lastLat != null) {
            const dist = calcDistance(this._lastLat, this._lastLng, latitude, longitude);
            if (dist < 1) return;
          }
          this._lastLat = latitude;
          this._lastLng = longitude;
          this.setData({ latitude, longitude });
          this.loadNearbyParking();
        }
      });
    }, 800);
  },

  // ========== 搜索 ==========

  onSearch(e) {
    const keyword = e.detail.value;
    if (!keyword) return;
    const url = `https://apis.map.qq.com/ws/place/v1/search?keyword=${encodeURIComponent(keyword)}&boundary=region(广州,0)&key=AS4BZ-MEUEQ-3RC5O-BI6OL-K7CQJ-56FLZ`;
    wx.request({
      url,
      fail: (err) => console.error('Map search error:', err),
      success: async (res) => {
        if (res.data && res.data.data && res.data.data.length > 0) {
          const loc = res.data.data[0].location;
          this._lastLat = loc.lat;
          this._lastLng = loc.lng;
          this.setData({ latitude: loc.lat, longitude: loc.lng, scale: 15 });
          await this.loadNearbyParking();
        }
      }
    });
  },

  // ========== 登录 ==========

  async loginUser() {
    try {
      const res = await callFunction('login');
      if (res && res.openid) {
        app.globalData.userOpenid = res.openid;
      }
    } catch (e) {
      console.error('loginUser error:', e);
    }
  },

  // ========== 详情 & 投票 ==========

  closeDetail() {
    this.setData({ showDetail: false, selectedParking: null, userVote: null });
  },

  async doVote(e) {
    const voteType = e.currentTarget.dataset.type;
    const parkingId = this.data.selectedParking._id;
    try {
      const res = await callFunction('voteParking', { parking_id: parkingId, vote_type: voteType });
      if (res && res.success) {
        this.setData({ userVote: voteType });
        wx.showToast({ title: voteType === 'up' ? '已推荐' : '已标记', icon: 'none' });
      } else {
        wx.showToast({ title: (res && res.message) || '操作失败', icon: 'none' });
      }
    } catch (e) {
      console.error('doVote error:', e);
      wx.showToast({ title: '网络错误，请重试', icon: 'none' });
    }
  },

  goReport() {
    const parking = this.data.selectedParking;
    wx.navigateTo({
      url: `/pages/report/report?parkingId=${parking._id}&parkingName=${encodeURIComponent(parking.name || '')}&rate=${parking.hourly_rate || ''}`
    });
  }
});
