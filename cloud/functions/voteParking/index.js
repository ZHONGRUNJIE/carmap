const cloud = require('wx-server-sdk');
cloud.init({ env: 'cloud1-d8gynwukpbf441396' });
const db = cloud.database();
const _ = db.command;

exports.main = async (event) => {
  try {
    const wxContext = cloud.getWXContext();
    const openid = wxContext.OPENID;
    const { parking_id, vote_type } = event;

    if (!parking_id || !['up', 'down'].includes(vote_type)) {
      return { success: false, message: '参数错误' };
    }

    const existing = await db.collection('votes')
      .where({ user_id: openid, parking_id })
      .get();

    if (existing.data.length > 0) {
      return { success: false, message: '已投过票' };
    }

    await db.collection('votes').add({
      data: {
        user_id: openid,
        parking_id,
        vote_type,
        created_at: new Date()
      }
    });

    const field = vote_type === 'up' ? 'up_votes' : 'down_votes';
    await db.collection('parking_lots').doc(parking_id).update({
      data: { [field]: _.inc(1) }
    });

    return { success: true };
  } catch (e) {
    console.error('voteParking error:', e);
    return { success: false, message: e.message || 'voteParking failed', error: String(e) };
  }
};
