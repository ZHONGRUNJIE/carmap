const cloud = require('wx-server-sdk');
cloud.init({ env: 'cloud1-d8gynwukpbf441396' });
const db = cloud.database();
const _ = db.command;

exports.main = async (event) => {
  try {
    const { area, limit = 10 } = event;

    const conditions = { city: 'guangzhou', up_votes: _.gt(0) };
    if (area) conditions.area = area;

    const voted = await db.collection('parking_lots')
      .where(conditions)
      .orderBy('up_votes', 'desc')
      .limit(limit)
      .field({
        name: true, area: true, hourly_rate: true, daily_cap: true,
        up_votes: true, down_votes: true, address: true
      })
      .get();

    if (voted.data.length < limit) {
      const cheapConditions = { city: 'guangzhou', hourly_rate: _.gt(0) };
      if (area) cheapConditions.area = area;
      if (voted.data.length > 0) {
        cheapConditions._id = _.nin(voted.data.map(v => v._id));
      }

      const cheap = await db.collection('parking_lots')
        .where(cheapConditions)
        .orderBy('hourly_rate', 'asc')
        .limit(limit - voted.data.length)
        .field({
          name: true, area: true, hourly_rate: true, daily_cap: true,
          up_votes: true, down_votes: true, address: true
        })
        .get();

      return { success: true, data: [...voted.data, ...cheap.data] };
    }

    return { success: true, data: voted.data };
  } catch (e) {
    console.error('getRanking error:', e);
    return { success: false, message: e.message || 'getRanking failed', error: String(e) };
  }
};
