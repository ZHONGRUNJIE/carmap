const cloud = require('wx-server-sdk');
cloud.init({ env: 'cloud1-d8gynwukpbf441396' });
const db = cloud.database();

exports.main = async (event) => {
  try {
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
  } catch (e) {
    console.error('reportPrice error:', e);
    return { success: false, message: e.message || 'reportPrice failed', error: String(e) };
  }
};
