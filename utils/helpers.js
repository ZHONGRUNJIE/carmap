// 根据价格返回颜色，未知价格返回灰色
function getPriceColor(rate) {
  if (rate == null) return '#94A3B8';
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
