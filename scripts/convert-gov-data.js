/**
 * 将广州市交通运输局 API 数据转换为 parking_lots 云数据库格式
 * 用法: node scripts/convert-gov-data.js
 * 输入: data/parking_lots_full_*.json（最新的全量数据）
 * 输出: data/parking_lots_import.json（云数据库导入用）
 */

const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', 'data');

// 找到最新的全量数据文件
const files = fs.readdirSync(DATA_DIR).filter(f => f.startsWith('parking_lots_full_'));
if (files.length === 0) {
  console.error('未找到数据文件，请先运行 scripts/fetch_parking_data.py');
  process.exit(1);
}
const inputFile = path.join(DATA_DIR, files.sort().reverse()[0]);
console.log(`输入: ${inputFile}`);

const raw = JSON.parse(fs.readFileSync(inputFile, 'utf-8'));

/**
 * 从 day_fee 文本解析时薪（元/小时）
 * 支持的格式：
 *   "5元/小时" → 5       "4元每小时" → 4       "每小时5元" → 5
 *   "2.5元/小时" → 2.5   "4元/15分钟" → 16    "5元三小时" → 1.67
 *   "4元/小时，..." → 4  "5元/时" → 5         "0", "无", "N/A" → null
 */
function parseHourlyRate(text) {
  if (!text || text === '0' || text === '无' || text === 'N/A') return null;

  const cleaned = text.replace(/\s+/g, '');

  // 4元/15分钟 → 16元/小时
  const per15min = cleaned.match(/([\d.]+)元\/15分钟/);
  if (per15min) return parseFloat((parseFloat(per15min[1]) * 4).toFixed(1));

  // 4元/30分钟, 2.5元/半小时 → *2
  const per30min = cleaned.match(/([\d.]+)元\/(30分钟|半小时)/);
  if (per30min) return parseFloat((parseFloat(per30min[1]) * 2).toFixed(1));

  // X元三小时, X元两小时
  const perNHours = cleaned.match(/([\d.]+)元[三两四五]小时/);
  if (perNHours) {
    const digits = cleaned.match(/[\d.]+元([三两三两四五六七八])小时/);
    const map = { '三': 3, '两': 2, '四': 4, '五': 5, '六': 6, '七': 7, '八': 8 };
    const hours = map[digits?.[1]] || 3;
    return parseFloat((parseFloat(perNHours[1]) / hours).toFixed(1));
  }

  // 5元三小时（前面无/）
  // 已在上面的正则覆盖

  // "5元/小时" / "5元/时" / "5元1小时" / "5元每小时" / "每小时5元" / "5元/小时，..."
  const perHour = cleaned.match(/([\d.]+)元[\/每]?(小时|时|1小时)/);
  if (perHour) return parseFloat(perHour[1]);

  const perHourRev = cleaned.match(/每小时([\d.]+)元/);
  if (perHourRev) return parseFloat(perHourRev[1]);

  const oneHour = cleaned.match(/([\d.]+)元1小时/);
  if (oneHour) return parseFloat(oneHour[1]);

  // 5元三小时后2元/小时（复杂格式，取第一个价格）
  const complex = cleaned.match(/([\d.]+)元[\/每]?(小时|时)/);
  if (complex) return parseFloat(complex[1]);

  return null;
}

/**
 * 将一条原始记录转为 parking_lots 格式
 */
function convertLot(lot) {
  const hourlyRate = parseHourlyRate(lot.day_fee);
  const dailyCap = lot.oneday_limit_fee || null;

  return {
    name: lot.name,
    city: 'guangzhou',
    area: lot.area,
    address: lot.address,
    // 坐标
    lat: lot.lat,
    lng: lot.lng,
    // 核心价格字段
    hourly_rate: hourlyRate,
    daily_cap: dailyCap,
    // 原始文本（保留供 UI 展示）
    day_fee_text: lot.day_fee,
    night_fee_text: lot.night_fee,
    other_fee_text: lot.other_fee,
    // 停车场属性
    charge_type: lot.charge_type,
    capacity: lot.total_spaces,
    service_type: lot.service_type,
    building_type: lot.building_type,
    // 设施
    ev_fast_chargers: lot.ev_fast_chargers || 0,
    ev_slow_chargers: lot.ev_slow_chargers || 0,
    has_public_toilets: lot.has_public_toilets || false,
    payment_methods: lot.payment_methods || [],
    // 投票
    up_votes: 0,
    down_votes: 0,
    // 来源
    source: 'gov',
    gov_id: lot.id,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  };
}

// 转换数据
console.log(`原始数据: ${raw.data.length} 条`);

// 过滤：只保留公共停车场，且有坐标的
const converted = raw.data
  .filter(lot => lot.service_type === '公共停车场' && lot.lat && lot.lng)
  .map(convertLot);

console.log(`转换后: ${converted.length} 条（公共停车场，有坐标）`);

// 统计
const withRate = converted.filter(l => l.hourly_rate != null);
const withCap = converted.filter(l => l.daily_cap != null);
const noRate = converted.filter(l => l.hourly_rate == null);
console.log(`有解析出时薪: ${withRate.length} 条 (${(withRate.length / converted.length * 100).toFixed(1)}%)`);
console.log(`有24h封顶价: ${withCap.length} 条`);
console.log(`未能解析时薪: ${noRate.length} 条`);

// 各区统计
const areaStats = {};
for (const l of converted) {
  const a = l.area || '未知';
  if (!areaStats[a]) areaStats[a] = { total: 0, withRate: 0, avgCap: 0, capSum: 0 };
  areaStats[a].total++;
  if (l.hourly_rate != null) areaStats[a].withRate++;
  if (l.daily_cap != null) { areaStats[a].capSum += l.daily_cap; areaStats[a].avgCap = areaStats[a].capSum / areaStats[a].total; }
}

console.log('\n各区转换情况:');
for (const [area, stats] of Object.entries(areaStats).sort((a, b) => b[1].total - a[1].total)) {
  console.log(`  ${area}: ${stats.total}条, 时薪解析率${(stats.withRate / stats.total * 100).toFixed(0)}%, 平均封顶${stats.avgCap.toFixed(0)}元`);
}

// 输出
const outputFile = path.join(DATA_DIR, 'parking_lots_import.json');
fs.writeFileSync(outputFile, JSON.stringify(converted, null, 2), 'utf-8');
console.log(`\n输出: ${outputFile}`);
console.log(`文件大小: ${(fs.statSync(outputFile).size / 1024 / 1024).toFixed(1)} MB`);
console.log('\n导入方法: 微信开发者工具 → 云开发 → 数据库 → parking_lots → 导入 JSON');

// 同时输出一个精简版（前 200 条，用于快速测试）
const sampleFile = path.join(DATA_DIR, 'parking_lots_sample.json');
const sample = converted
  .filter(l => l.hourly_rate != null)
  .sort((a, b) => a.hourly_rate - b.hourly_rate)
  .slice(0, 200);
fs.writeFileSync(sampleFile, JSON.stringify(sample, null, 2), 'utf-8');
console.log(`测试样本: ${sampleFile} (${sample.length} 条，最便宜的前 200)`);
