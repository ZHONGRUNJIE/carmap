const cloud = require('wx-server-sdk');
cloud.init({ env: 'cloud1-d8gynwukpbf441396' });
const db = cloud.database();

exports.main = async (event) => {
  try {
    const wxContext = cloud.getWXContext();
    const openid = wxContext.OPENID;

    const existing = await db.collection('users').where({ openid }).get();
    if (existing.data.length === 0) {
      await db.collection('users').add({
        data: { openid, created_at: new Date() }
      });
    }

    return { openid };
  } catch (e) {
    console.error('login error:', e);
    return { success: false, message: e.message || 'login failed', error: String(e) };
  }
};
