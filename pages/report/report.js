const { callFunction } = require('../../utils/cloud');

Page({
  data: {
    parkingId: '',
    parkingName: '',
    currentRate: '',
    reportedRate: ''
  },

  goBack() {
    wx.navigateBack();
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
