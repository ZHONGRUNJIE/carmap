App({
  onLaunch() {
    wx.cloud.init({ env: 'cloud1-d8gynwukpbf441396', traceUser: true });
  },
  globalData: {
    userOpenid: null
  }
});
