# 广州停车助手 实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 从零搭建广州停车助手微信小程序，实现地图停车费展示 + 点赞/拉踩 + 价格纠错

**Architecture:** 微信小程序原生 + 云开发。两个页面（map 主页面、report 纠错页），四个云函数（searchParking、voteParking、getRanking、reportPrice），四张云数据库表

**Tech Stack:** 微信小程序原生框架、微信云开发（云数据库 + 云函数 Node.js）、腾讯地图（内置 map 组件）

---

## 文件结构

```
carmap/
├── project.config.json        # 小程序项目配置
├── app.js                     # 应用入口
├── app.json                   # 应用配置（页面注册、窗口样式）
├── app.wxss                   # 全局样式
├── utils/
│   ├── cloud.js               # 云开发初始化
│   └── helpers.js             # 价格颜色计算、距离格式化
├── pages/
│   ├── map/
│   │   ├── map.js             # 地图主页面逻辑
│   │   ├── map.json           # 页面配置
│   │   ├── map.wxml           # 页面模板
│   │   └── map.wxss           # 页面样式
│   └── report/
│       ├── report.js          # 价格纠错页逻辑
│       ├── report.json        # 页面配置
│       ├── report.wxml        # 页面模板
│       └── report.wxss        # 页面样式
└── cloud/
    └── functions/
        ├── searchParking/
        │   ├── index.js
        │   └── package.json
        ├── voteParking/
        │   ├── index.js
        │   └── package.json
        ├── getRanking/
        │   ├── index.js
        │   └── package.json
        └── reportPrice/
            ├── index.js
            └── package.json
```

---

### Task 1: 项目脚手架

**Files:**
- Create: `project.config.json`
- Create: `app.json`
- Create: `app.js`
- Create: `app.wxss`

- [ ] **Step 1: 创建 project.config.json**

```json
{
  "appid": "YOUR_APPID",
  "projectname": "carmap",
  "description": "广州停车助手",
  "miniprogramRoot": "",
  "cloudfunctionRoot": "cloud/functions/",
  "setting": {
    "urlCheck": false,
    "es6": true,
    "postcss": true,
    "minified": true
  },
  "compileType": "miniprogram",
  "libVersion": "3.0.0"
}
```

- [ ] **Step 2: 创建 app.json**

```json
{
  "pages": [
    "pages/map/map",
    "pages/report/report"
  ],
  "window": {
    "navigationStyle": "custom",
    "backgroundTextStyle": "light"
  },
  "cloud": true,
  "sitemapLocation": "sitemap.json"
}
```

- [ ] **Step 3: 创建 app.js**

```javascript
App({
  onLaunch() {
    wx.cloud.init({ env: 'YOUR_ENV_ID', traceUser: true });
  },
  globalData: {
    userOpenid: null
  }
});
```

- [ ] **Step 4: 创建 app.wxss**

```css
page {
  font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Helvetica Neue", sans-serif;
  margin: 0;
  padding: 0;
  height: 100%;
}
```

---

### Task 2: 工具函数

**Files:**
- Create: `utils/cloud.js`
- Create: `utils/helpers.js`

- [ ] **Step 1: 创建 utils/cloud.js**

```javascript
const db = wx.cloud.database();
const _ = db.command;

function callFunction(name, data) {
  return wx.cloud.callFunction({ name, data }).then(res => res.result);
}

module.exports = { db, _, callFunction };
```

- [ ] **Step 2: 创建 utils/helpers.js**

```javascript
// 根据价格返回颜色
function getPriceColor(rate) {
  if (rate <= 4) return '#10B981';
  if (rate <= 7) return '#F59E0B';
  return '#EF4444';
}

// 计算两点距离 (Haversine)  返回公里
function calcDistance(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

// 格式化距离显示
function formatDistance(km) {
  if (km < 1) return Math.round(km * 1000) + 'm';
  return km.toFixed(1) + 'km';
}

module.exports = { getPriceColor, calcDistance, formatDistance };
```

---

### Task 3: 云函数 — searchParking

**Files:**
- Create: `cloud/functions/searchParking/package.json`
- Create: `cloud/functions/searchParking/index.js`

- [ ] **Step 1: 创建 package.json**

```json
{ "name": "searchParking", "version": "1.0.0", "dependencies": {} }
```

- [ ] **Step 2: 创建 index.js**

```javascript
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const _ = db.command;

exports.main = async (event) => {
  const { latitude, longitude, radius = 3, city = 'guangzhou', keyword } = event;

  let query = db.collection('parking_lots').where({
    city,
    location: _.geoNear({
      geometry: db.Geo.Point(longitude, latitude),
      minDistance: 0,
      maxDistance: radius * 1000
    })
  });

  const result = await query.orderBy('hourly_rate', 'asc').limit(50).get();
  return { success: true, data: result.data, total: result.data.length };
};
```

---

### Task 4: 云函数 — voteParking

**Files:**
- Create: `cloud/functions/voteParking/package.json`
- Create: `cloud/functions/voteParking/index.js`

- [ ] **Step 1: 创建 package.json**

```json
{ "name": "voteParking", "version": "1.0.0", "dependencies": {} }
```

- [ ] **Step 2: 创建 index.js**

```javascript
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const _ = db.command;

exports.main = async (event) => {
  const wxContext = cloud.getWXContext();
  const openid = wxContext.OPENID;
  const { parking_id, vote_type } = event; // vote_type: 'up' | 'down'

  if (!parking_id || !['up', 'down'].includes(vote_type)) {
    return { success: false, message: '参数错误' };
  }

  // 检查是否已投票
  const existing = await db.collection('votes')
    .where({ user_id: openid, parking_id })
    .get();

  if (existing.data.length > 0) {
    return { success: false, message: '已投过票' };
  }

  // 写入投票记录
  await db.collection('votes').add({
    data: {
      user_id: openid,
      parking_id,
      vote_type,
      created_at: new Date()
    }
  });

  // 更新停车场计数
  const field = vote_type === 'up' ? 'up_votes' : 'down_votes';
  await db.collection('parking_lots').doc(parking_id).update({
    data: { [field]: _.inc(1) }
  });

  return { success: true };
};
```

---

### Task 5: 云函数 — getRanking

**Files:**
- Create: `cloud/functions/getRanking/package.json`
- Create: `cloud/functions/getRanking/index.js`

- [ ] **Step 1: 创建 package.json**

```json
{ "name": "getRanking", "version": "1.0.0", "dependencies": {} }
```

- [ ] **Step 2: 创建 index.js**

```javascript
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const _ = db.command;

exports.main = async (event) => {
  const { city = 'guangzhou', limit = 4 } = event;
  const result = await db.collection('parking_lots')
    .where({ city, up_votes: _.gt(0) })
    .orderBy('up_votes', 'desc')
    .limit(limit)
    .field({ name: true, up_votes: true, hourly_rate: true })
    .get();

  return { success: true, data: result.data };
};
```

---

### Task 6: 云函数 — reportPrice

**Files:**
- Create: `cloud/functions/reportPrice/package.json`
- Create: `cloud/functions/reportPrice/index.js`

- [ ] **Step 1: 创建 package.json**

```json
{ "name": "reportPrice", "version": "1.0.0", "dependencies": {} }
```

- [ ] **Step 2: 创建 index.js**

```javascript
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

exports.main = async (event) => {
  const wxContext = cloud.getWXContext();
  const openid = wxContext.OPENID;
  const { parking_id, reported_rate } = event;

  if (!parking_id || !reported_rate) {
    return { success: false, message: '参数错误' };
  }

  await db.collection('price_reports').add({
    data: {
      user_id: openid,
      parking_id,
      reported_rate: Number(reported_rate),
      status: 'pending',
      created_at: new Date()
    }
  });

  return { success: true, message: '已提交纠错' };
};
```

---

### Task 7: 地图主页面 — 基础结构

**Files:**
- Create: `pages/map/map.json`
- Create: `pages/map/map.wxml`
- Create: `pages/map/map.wxss`
- Create: `pages/map/map.js`

- [ ] **Step 1: 创建 pages/map/map.json**

```json
{
  "usingComponents": {},
  "disableScroll": true
}
```

- [ ] **Step 2: 创建 pages/map/map.wxml — 地图 + 搜索框骨架**

```xml
<view class="container">
  <map
    id="parkingMap"
    class="map"
    latitude="{{latitude}}"
    longitude="{{longitude}}"
    scale="{{scale}}"
    markers="{{markers}}"
    show-location="{{true}}"
    bindmarkertap="onMarkerTap"
    bindregionchange="onRegionChange"
  />

  <!-- 左上角名称角标 -->
  <view class="app-name">广州停车助手</view>

  <!-- 右上角榜单 -->
  <view class="ranking-panel" wx:if="{{ranking.length}}">
    <view
      class="ranking-item"
      wx:for="{{ranking}}"
      wx:key="_id"
    >
      <text class="ranking-index rank-{{index + 1}}">{{index + 1}}</text>
      <text class="ranking-name">{{item.name}}</text>
      <view class="ranking-vote">
        <image class="thumb-icon" src="/images/thumb-up.svg" />
        <text>{{item.up_votes}}</text>
      </view>
    </view>
  </view>

  <!-- 底部搜索框 -->
  <view class="search-bar">
    <image class="search-icon" src="/images/search.svg" />
    <input
      class="search-input"
      placeholder="去哪停车？"
      bindconfirm="onSearch"
      confirm-type="search"
    />
  </view>
</view>
```

- [ ] **Step 3: 创建 pages/map/map.wxss**

```css
.container { position:relative; height:100vh; overflow:hidden; }
.map { width:100%; height:100%; }

.app-name {
  position:absolute; top:14px; left:14px;
  color:rgba(0,0,0,0.22); font-size:10px; letter-spacing:0.8px;
}

.ranking-panel {
  position:absolute; top:12px; right:10px; z-index:20;
  background:rgba(255,255,255,0.72);
  backdrop-filter:blur(20px); -webkit-backdrop-filter:blur(20px);
  border-radius:14px; padding:10px 12px; width:138px;
  box-shadow:0 4px 16px rgba(0,0,0,0.06);
}
.ranking-item {
  display:flex; align-items:center; gap:6px; margin-bottom:5px;
  font-size:11px; color:#334155;
}
.ranking-item:last-child { margin-bottom:0; }
.ranking-index {
  width:15px; height:15px; display:flex; align-items:center;
  justify-content:center; font-size:10px; font-weight:700;
  border-radius:4px; flex-shrink:0;
}
.rank-1 { color:#0D9488; background:#F0FDF9; }
.rank-2 { color:#64748B; background:#F1F5F9; }
.rank-3 { color:#94A3B8; background:#F8FAFC; }
.rank-4 { color:#CBD5E1; background:#F8FAFC; }
.ranking-name {
  flex:1; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;
  font-weight:500; color:#1E293B;
}
.ranking-vote {
  display:flex; flex-direction:column; align-items:center;
  flex-shrink:0; line-height:1;
}
.ranking-vote image { width:13px; height:13px; opacity:0.5; }
.ranking-vote text { font-size:9px; color:#64748B; font-weight:500; }

.search-bar {
  position:absolute; bottom:50px; left:40px; right:40px; z-index:20;
  background:rgba(255,255,255,0.88);
  backdrop-filter:blur(20px); -webkit-backdrop-filter:blur(20px);
  border-radius:22px; padding:10px 18px;
  display:flex; align-items:center; gap:8px;
  box-shadow:0 6px 20px rgba(0,0,0,0.08);
}
.search-icon { width:15px; height:15px; opacity:0.4; }
.search-input { flex:1; font-size:13px; color:#94A3B8; }
```

- [ ] **Step 4: 创建 pages/map/map.js — 基础逻辑**

```javascript
const app = getApp();
const { db, callFunction } = require('../../utils/cloud');
const { getPriceColor, calcDistance, formatDistance } = require('../../utils/helpers');

Page({
  data: {
    latitude: 23.1291,
    longitude: 113.2644,
    scale: 14,
    markers: [],
    ranking: [],
    selectedParking: null,
    showDetail: false,
    userVote: null
  },

  onLoad() {
    this.loadRanking();
    this.loadNearbyParking();
    this.loginUser();
  },

  async loadRanking() {
    const res = await callFunction('getRanking', { city: 'guangzhou', limit: 4 });
    if (res.success) this.setData({ ranking: res.data });
  },

  async loadNearbyParking() {
    const { latitude, longitude } = this.data;
    const res = await callFunction('searchParking', { latitude, longitude, radius: 5 });
    if (res.success) this.buildMarkers(res.data);
  },

  buildMarkers(parkingLots) {
    const markers = parkingLots.map((p, i) => ({
      id: i,
      _dbId: p._id,
      latitude: p.location.latitude,
      longitude: p.location.longitude,
      width: 40,
      height: 40,
      iconPath: '',
      label: { content: '¥' + p.hourly_rate + '/时', fontSize: 11, anchorY: -18,
               bgColor: getPriceColor(p.hourly_rate), color: '#fff',
               borderRadius: 10, padding: 6 },
      callout: { content: p.name, fontSize: 11, padding: 8, borderRadius: 8,
                 display: 'BYCLICK' }
    }));
    this.setData({ markers });
  },

  onMarkerTap(e) {
    const marker = this.data.markers[e.detail.markerId];
    const parkingLot = { _id: marker._dbId, ...marker };
    this.setData({ selectedParking: parkingLot, showDetail: true });
  },

  onSearch(e) {
    const keyword = e.detail.value;
    if (!keyword) return;
    // 使用微信地点搜索获取坐标
    wx.request({
      url: `https://apis.map.qq.com/ws/place/v1/search?keyword=${keyword}&boundary=region(广州,0)&key=YOUR_MAP_KEY`,
      success: async (res) => {
        if (res.data.data && res.data.data.length > 0) {
          const loc = res.data.data[0].location;
          this.setData({ latitude: loc.lat, longitude: loc.lng, scale: 15 });
          await this.loadNearbyParking();
        }
      }
    });
  },

  onRegionChange(e) {
    if (e.type === 'end') {
      // 地图拖动结束后重新加载周边停车场
    }
  },

  async loginUser() {
    const res = await callFunction('login');
    if (res && res.openid) {
      app.globalData.userOpenid = res.openid;
    }
  },

  closeDetail() {
    this.setData({ showDetail: false, selectedParking: null, userVote: null });
  },

  async doVote(e) {
    const voteType = e.currentTarget.dataset.type;
    const parkingId = this.data.selectedParking._id;
    const res = await callFunction('voteParking', { parking_id: parkingId, vote_type: voteType });
    if (res.success) {
      this.setData({ userVote: voteType });
      wx.showToast({ title: voteType === 'up' ? '已推荐' : '已标记', icon: 'none' });
    } else {
      wx.showToast({ title: res.message || '操作失败', icon: 'none' });
    }
  },

  goReport() {
    const parking = this.data.selectedParking;
    wx.navigateTo({
      url: `/pages/report/report?parkingId=${parking._id}&parkingName=${parking.label ? parking.label.content : ''}`
    });
  }
});
```

---

### Task 8: 地图页面 — 详情卡片模板

**Modify:** `pages/map/map.wxml` — 在 `</view>` (container 结束标签) 之前添加底部详情浮层

- [ ] **Step 1: 添加详情卡片 WXML**

```xml
  <!-- 底部详情浮层 -->
  <view class="detail-overlay" wx:if="{{showDetail}}" bindtap="closeDetail">
    <view class="detail-card" catchtap="">
      <view class="detail-handle" />
      <view class="detail-header">
        <view>
          <view class="detail-name">{{selectedParking.callout.content}}</view>
          <view class="detail-info">距目的地 200m · 约200车位</view>
        </view>
        <view class="detail-price">
          <text class="price-num">¥{{selectedParking.label ? selectedParking.label.content : ''}}</text>
          <text class="price-unit">/时</text>
        </view>
      </view>

      <view class="detail-divider" />

      <!-- 是否推荐 -->
      <view class="vote-row">
        <text class="vote-label">是否推荐？</text>
        <view class="vote-btn {{userVote === 'up' ? 'voted' : ''}}" data-type="up" bindtap="doVote">
          <image class="vote-icon" src="/images/thumb-up.svg" />
          <text class="vote-count">12</text>
        </view>
        <view class="vote-btn {{userVote === 'down' ? 'voted' : ''}}" data-type="down" bindtap="doVote">
          <image class="vote-icon" src="/images/thumb-down.svg" />
          <text class="vote-count">2</text>
        </view>
      </view>

      <view class="detail-divider" />

      <!-- 纠错入口 -->
      <view class="report-link" bindtap="goReport">
        <text>价格不对？点此纠错</text>
      </view>
    </view>
  </view>
```

- [ ] **Step 2: 添加详情卡片样式到 map.wxss**

```css
.detail-overlay {
  position:fixed; inset:0; z-index:100;
  background:rgba(0,0,0,0.2);
}
.detail-card {
  position:absolute; bottom:0; left:0; right:0;
  background:white; border-radius:24px 24px 0 0;
  padding:20px 22px 28px;
  box-shadow:0 -6px 30px rgba(0,0,0,0.1);
}
.detail-handle {
  width:32px; height:4px; background:#E2E8F0;
  border-radius:2px; margin:0 auto 16px;
}
.detail-header {
  display:flex; justify-content:space-between; align-items:flex-start;
  margin-bottom:14px;
}
.detail-name { font-size:18px; font-weight:600; color:#1E293B; margin-bottom:4px; }
.detail-info { color:#94A3B8; font-size:11px; }
.detail-price { text-align:right; }
.price-num { font-size:24px; font-weight:700; color:#EF4444; }
.price-unit { font-size:13px; font-weight:500; color:#EF4444; }

.detail-divider { height:1px; background:#F1F5F9; margin:12px 0; }

.vote-row {
  display:flex; align-items:center; gap:12px; padding:6px 0;
}
.vote-label { color:#94A3B8; font-size:12px; flex-shrink:0; }
.vote-btn {
  display:flex; flex-direction:column; align-items:center; gap:4px;
  padding:10px 20px;
  background:#F8FAFC; border-radius:12px;
  border:1.5px solid #E2E8F0;
}
.vote-btn.voted {
  background:#ECFDF5; border-color:#10B981;
}
.vote-icon { width:20px; height:20px; opacity:0.5; }
.vote-btn.voted .vote-icon { opacity:1; }
.vote-count { font-size:13px; font-weight:600; color:#64748B; }
.vote-btn.voted .vote-count { color:#059669; }

.report-link { text-align:center; }
.report-link text { color:#94A3B8; font-size:11px; }
```

---

### Task 9: 纠错页面

**Files:**
- Create: `pages/report/report.json`
- Create: `pages/report/report.wxml`
- Create: `pages/report/report.wxss`
- Create: `pages/report/report.js`

- [ ] **Step 1: 创建 pages/report/report.json**

```json
{
  "usingComponents": {},
  "navigationBarTitleText": "纠错"
}
```

- [ ] **Step 2: 创建 pages/report/report.wxml**

```xml
<view class="report-page">
  <view class="report-card">
    <view class="report-label">停车场</view>
    <view class="report-name">{{parkingName}}</view>

    <view class="report-label">当前价格</view>
    <view class="current-price">¥{{currentRate}}/时</view>

    <view class="report-label">实际价格（元/时）</view>
    <input
      class="price-input"
      type="digit"
      placeholder="输入实际价格"
      value="{{reportedRate}}"
      bindinput="onRateInput"
    />

    <button class="submit-btn" bindtap="onSubmit">提交纠错</button>
  </view>
</view>
```

- [ ] **Step 3: 创建 pages/report/report.wxss**

```css
.report-page {
  min-height:100vh; background:#F8FAFC; padding:20px;
}
.report-card {
  background:white; border-radius:16px; padding:24px;
  box-shadow:0 2px 12px rgba(0,0,0,0.06);
}
.report-label {
  font-size:13px; color:#94A3B8; margin-bottom:6px; margin-top:16px;
}
.report-label:first-child { margin-top:0; }
.report-name { font-size:17px; font-weight:600; color:#1E293B; }
.current-price { font-size:15px; color:#EF4444; font-weight:600; }
.price-input {
  border:1.5px solid #E2E8F0; border-radius:12px;
  padding:12px 16px; font-size:16px; margin-top:4px;
}
.submit-btn {
  margin-top:24px; background:#10B981; color:white;
  border-radius:12px; font-size:16px; font-weight:600;
}
```

- [ ] **Step 4: 创建 pages/report/report.js**

```javascript
const { callFunction } = require('../../utils/cloud');

Page({
  data: {
    parkingId: '',
    parkingName: '',
    currentRate: '',
    reportedRate: ''
  },

  onLoad(options) {
    this.setData({
      parkingId: options.parkingId || '',
      parkingName: decodeURIComponent(options.parkingName || ''),
      currentRate: options.rate || ''
    });
  },

  onRateInput(e) {
    this.setData({ reportedRate: e.detail.value });
  },

  async onSubmit() {
    const { parkingId, reportedRate } = this.data;
    if (!reportedRate || isNaN(reportedRate)) {
      wx.showToast({ title: '请输入有效价格', icon: 'none' });
      return;
    }
    const res = await callFunction('reportPrice', {
      parking_id: parkingId,
      reported_rate: Number(reportedRate)
    });
    if (res.success) {
      wx.showToast({ title: '已提交，感谢反馈', icon: 'success' });
      setTimeout(() => wx.navigateBack(), 1500);
    } else {
      wx.showToast({ title: res.message || '提交失败', icon: 'none' });
    }
  }
});
```

---

### Task 10: SVG 图标资源

**Files:**
- Create: `images/thumb-up.svg`
- Create: `images/thumb-down.svg`
- Create: `images/search.svg`

- [ ] **Step 1: 创建 images/thumb-up.svg**

```xml
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#94A3B8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
  <path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3H14Z"/>
  <rect x="2" y="9" width="4" height="13" rx="1"/>
</svg>
```

- [ ] **Step 2: 创建 images/thumb-down.svg**

```xml
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#94A3B8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
  <path d="M10 15v4a3 3 0 0 0 3 3l4-9V2H5.72a2 2 0 0 0-2 1.7l-1.38 9a2 2 0 0 0 2 2.3H10Z"/>
  <rect x="18" y="2" width="4" height="13" rx="1"/>
</svg>
```

- [ ] **Step 3: 创建 images/search.svg**

```xml
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#94A3B8" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
  <circle cx="11" cy="11" r="8"/>
  <path d="m21 21-4.3-4.3"/>
</svg>
```

---

### Task 11: 云数据库初始化

此任务在微信开发者工具的云开发控制台中手动操作。

- [ ] **Step 1: 创建 parking_lots 集合**

在云开发控制台 → 数据库 → 新建集合 `parking_lots`。
添加索引：`city` (升序) + `location` (地理位置索引)。

- [ ] **Step 2: 创建 votes 集合**

新建集合 `votes`。添加索引：`user_id` + `parking_id`（唯一索引，防止重复投票）。

- [ ] **Step 3: 创建 price_reports 集合**

新建集合 `price_reports`。无需额外索引。

- [ ] **Step 4: 创建 users 集合**

新建集合 `users`，权限设置为「仅创建者可读写」。

- [ ] **Step 5: 设置数据库权限**

除 `users` 外，其余集合安全规则设置为：
```json
{
  "read": true,
  "write": "auth.openid != null"
}
```

---

### Task 12: 种子数据导入脚本

**Files:**
- Create: `scripts/seed-data.js`

此脚本在本地 Node.js 环境运行，通过云开发 HTTP API 批量导入停车场数据。

- [ ] **Step 1: 创建 scripts/seed-data.js**

```javascript
// 种子数据：广州核心商圈停车场（示例）
const parkingLots = [
  {
    name: '天河城地下停车场', city: 'guangzhou',
    location: { latitude: 23.1322, longitude: 113.3199 },
    address: '天河路208号',
    hourly_rate: 6, daily_cap: 48, capacity: 200,
    up_votes: 12, down_votes: 2,
    created_at: new Date(), updated_at: new Date()
  },
  {
    name: '正佳广场停车场', city: 'guangzhou',
    location: { latitude: 23.1332, longitude: 113.3223 },
    address: '天河路228号',
    hourly_rate: 5, daily_cap: 40, capacity: 300,
    up_votes: 8, down_votes: 1,
    created_at: new Date(), updated_at: new Date()
  },
  {
    name: '体育西露天车场', city: 'guangzhou',
    location: { latitude: 23.1298, longitude: 113.3211 },
    address: '体育西路77号',
    hourly_rate: 4, daily_cap: 30, capacity: 80,
    up_votes: 6, down_votes: 0,
    created_at: new Date(), updated_at: new Date()
  },
  {
    name: '万菱汇停车场', city: 'guangzhou',
    location: { latitude: 23.1351, longitude: 113.3255 },
    address: '天河路230号',
    hourly_rate: 8, daily_cap: 60, capacity: 150,
    up_votes: 5, down_votes: 3,
    created_at: new Date(), updated_at: new Date()
  },
  {
    name: '太古汇停车场', city: 'guangzhou',
    location: { latitude: 23.1355, longitude: 113.3280 },
    address: '天河路383号',
    hourly_rate: 10, daily_cap: 80, capacity: 400,
    up_votes: 3, down_votes: 5,
    created_at: new Date(), updated_at: new Date()
  }
];

console.log(`准备导入 ${parkingLots.length} 条停车场数据`);

// 在微信开发者工具 → 云开发控制台 → 数据库 → parking_lots → 导入
// 将以上数据保存为 parking_lots.json，通过控制台「导入」功能批量导入
console.log('请将数据保存为 JSON 文件，在云开发控制台中导入到 parking_lots 集合');
console.log(JSON.stringify(parkingLots, null, 2));
```

- [ ] **Step 2: 运行脚本生成数据文件**

Run: `node scripts/seed-data.js`

- [ ] **Step 3: 在云开发控制台导入数据**

打开微信开发者工具 → 云开发 → 数据库 → `parking_lots` 集合 → 导入 → 选择生成的 JSON 文件。

---

### Task 13: 登录云函数

**Files:**
- Create: `cloud/functions/login/package.json`
- Create: `cloud/functions/login/index.js`

- [ ] **Step 1: 创建 package.json**

```json
{ "name": "login", "version": "1.0.0", "dependencies": {} }
```

- [ ] **Step 2: 创建 index.js**

```javascript
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

exports.main = async () => {
  const wxContext = cloud.getWXContext();
  const openid = wxContext.OPENID;

  // 查找或创建用户
  const existing = await db.collection('users').where({ openid }).get();
  if (existing.data.length === 0) {
    await db.collection('users').add({
      data: { openid, created_at: new Date() }
    });
  }

  return { openid };
};
```

---

## 执行顺序

1. Task 1 → 2 → 10 (基础设施，可并行)
2. Task 3 → 4 → 5 → 6 → 13 (云函数，可并行)
3. Task 7 → 8 → 9 (页面，按依赖顺序)
4. Task 11 → 12 (数据初始化)
