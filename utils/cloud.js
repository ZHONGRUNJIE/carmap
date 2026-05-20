/**
 * 云函数调用封装 — 自动重试 access_token 缺失错误
 *
 * 背景：wx.cloud.init() 在 App.onLaunch 中调用，但 Page.onLoad 可能先于
 * 云开发初始化完成就触发，导致首次 callFunction 报 "access_token missing"。
 * 这里加 3 次递增间隔重试，token 就绪后自动恢复。
 */

const MAX_RETRIES = 3;
const BASE_DELAY = 200; // ms，递增：200 → 400 → 800

function callFunction(name, data, attempt = 0) {
  return wx.cloud.callFunction({ name, data })
    .then(res => res.result)
    .catch(err => {
      const msg = err.errMsg || err.message || '';
      if (attempt < MAX_RETRIES && msg.includes('access_token missing')) {
        const delay = BASE_DELAY * Math.pow(2, attempt);
        console.warn(`[cloud] ${name} access_token 缺失，${delay}ms 后第 ${attempt + 1} 次重试...`);
        return new Promise(resolve => setTimeout(resolve, delay))
          .then(() => callFunction(name, data, attempt + 1));
      }
      throw err;
    });
}

module.exports = { callFunction };
