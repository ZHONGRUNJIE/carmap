const cloud = require('wx-server-sdk');
cloud.init({ env: 'cloud1-d8gynwukpbf441396' });
const db = cloud.database();
const _ = db.command;

/**
 * Haversine 距离计算（km）
 */
function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lng2 - lng1) * Math.PI / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

exports.main = async (event) => {
  try {
    const {
      latitude, longitude,
      radius = 5,
      city = 'guangzhou',
      area,
      keyword,
      max_hourly_rate,
      max_daily_cap,
      has_ev,
      limit = 50
    } = event;

    const conditions = { city };
    if (area) conditions.area = area;
    if (max_hourly_rate != null) conditions.hourly_rate = _.lte(max_hourly_rate);
    if (max_daily_cap) conditions.daily_cap = _.lte(max_daily_cap);
    if (keyword) conditions.name = db.RegExp({ regexp: keyword, options: 'i' });

    let latMin, latMax, lngMin, lngMax;
    if (latitude && longitude) {
      const latOffset = (radius / 111) * 1.5;
      const lngOffset = (radius / (111 * Math.cos((latitude || 23.12) * Math.PI / 180))) * 1.5;
      latMin = latitude - latOffset;
      latMax = latitude + latOffset;
      lngMin = longitude - lngOffset;
      lngMax = longitude + lngOffset;
    }

    let query = db.collection('parking_lots').where(conditions);
    const fetchLimit = Math.max(limit * 10, 300);
    const result = await query
      .field({
        name: true, area: true, address: true, city: true,
        lat: true, lng: true,
        hourly_rate: true, daily_cap: true, day_fee_text: true,
        charge_type: true, capacity: true,
        has_public_toilets: true, ev_fast_chargers: true, ev_slow_chargers: true,
        up_votes: true, down_votes: true
      })
      .limit(fetchLimit).get();

    let lots = result.data;

    if (latitude && longitude) {
      lots = lots.filter(lot => {
        if (lot.lat == null || lot.lng == null) return false;
        return lot.lat >= latMin && lot.lat <= latMax &&
               lot.lng >= lngMin && lot.lng <= lngMax;
      });
      lots = lots.map(lot => ({
        ...lot,
        _distance: haversineKm(latitude, longitude, lot.lat, lot.lng)
      }));
      lots = lots.filter(lot => lot._distance <= radius);
    }

    if (has_ev) {
      lots = lots.filter(lot => (lot.ev_fast_chargers > 0 || lot.ev_slow_chargers > 0));
    }

    lots.sort((a, b) => {
      const aRate = a.hourly_rate != null ? a.hourly_rate : 99999;
      const bRate = b.hourly_rate != null ? b.hourly_rate : 99999;
      if (aRate !== bRate) return aRate - bRate;
      return (a._distance || 0) - (b._distance || 0);
    });

    lots = lots.slice(0, limit);

    return { success: true, data: lots, total: lots.length };
  } catch (e) {
    console.error('searchParking error:', e);
    return { success: false, message: e.message || 'searchParking failed', error: String(e) };
  }
};
