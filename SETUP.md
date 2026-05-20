# 广州停车助手 — 部署指南

## 前置条件

1. 注册微信小程序账号 (mp.weixin.qq.com)，完成企业认证
2. 开通云开发环境
3. 申请腾讯地图 API Key (lbs.qq.com)，勾选 WebServiceAPI

## 配置步骤

### 1. 替换配置占位符

- `project.config.json`: 将 `YOUR_APPID` 替换为你的小程序 AppID
- `app.js`: 将 `YOUR_ENV_ID` 替换为云开发环境 ID
- `pages/map/map.js`: 将 `YOUR_MAP_KEY` 替换为腾讯地图 WebService Key

### 2. 云开发初始化

在微信开发者工具中：
1. 打开云开发控制台
2. 创建以下数据库集合：
   - `parking_lots`
   - `votes`（添加唯一索引：user_id + parking_id）
   - `price_reports`
   - `users`
3. 设置集合权限（除 users 外，read 为 `true`，write 为 `auth.openid != null`）
4. 上传所有云函数（cloud/functions/ 下的每个目录）

### 3. 导入停车场数据（重要）

数据来源：广州市交通运输局公开 API（10,630 条全量 → 7,457 条公共停车场）

```bash
# 1. 拉取最新数据（可选，data/ 目录已有转换好的数据）
python3 scripts/fetch_parking_data.py

# 2. 转换为云数据库导入格式
node scripts/convert-gov-data.js

# 3. 导入云数据库
# 微信开发者工具 → 云开发 → 数据库 → parking_lots → 导入
# 选择 data/parking_lots_import.json
```

### 4. 创建数据库索引

云开发 → 数据库 → parking_lots → 索引管理 → 添加：

| 字段 | 索引类型 | 说明 |
|------|----------|------|
| `location` | **地理位置索引** | 地图搜索必需 |
| `city` | 普通索引 | 多城市扩展 |
| `area` | 普通索引 | 按区过滤 |
| `hourly_rate` | 普通索引 | 价格排序 |

### 5. 配置合法域名

在小程序后台 → 开发 → 开发管理 → 服务器域名：
- request 合法域名：`https://apis.map.qq.com`

### 6. 预览测试

在微信开发者工具中点击「预览」，用微信扫码测试。
