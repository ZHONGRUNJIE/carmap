/**
 * 停车场数据导入指南
 *
 * 数据来源：广州市交通运输局停车信息管理系统公开 API
 *   https://www.tcc.jtj.gz.gov.cn/api/services/app/ParkingRegister/ParkingRegisterPublic/GetFormType2
 *
 * 导入步骤：
 *
 * 1. 拉取最新数据（可选，data/ 目录已有转换好的数据）：
 *    python3 scripts/fetch_parking_data.py
 *
 * 2. 转换为云数据库格式：
 *    node scripts/convert-gov-data.js
 *
 * 3. 导入云数据库：
 *    微信开发者工具 → 云开发 → 数据库 → parking_lots → 导入
 *    选择 data/parking_lots_import.json
 *
 * 4. 创建索引：
 *    云开发 → 数据库 → parking_lots → 索引管理 → 添加
 *    - city (普通索引)
 *    - area (普通索引)
 *    - hourly_rate (普通索引)
 *    - location (地理位置索引) ← 最重要！地图搜索必需
 *
 * 当前数据规模：~7,457 条公共停车场（全广州 11 区）
 */

console.log('请按上述步骤导入数据。');
console.log('详细部署指南见 SETUP.md');
