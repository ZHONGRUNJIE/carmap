# 广州停车助手 — 设计文档

日期：2026-05-19 | 状态：待审核

## 概述

微信小程序，帮助用户在广州查找目的地附近的停车场，比较价格，找到便宜的停车位。解决现有地图应用不标注停车场收费信息的痛点。

## 用户流程

1. 打开小程序 → 看到全屏地图，左上角有半透明「广州停车助手」角标
2. 地图上直接显示周边停车场标记，标记上标注每小时价格，绿/橙/红区分便宜/中等/贵
3. 右上角半透明榜单展示社区好评前 4 名停车场（按点赞数排序）
4. 底部搜索框输入目的地 → 地图定位到目的地 → 显示周边停车场及价格
5. 点击停车场标记 → 底部弹出详情卡片：名称、价格、距离、封顶价、车位数
6. 详情卡片内可点赞/拉踩（推荐/不推荐），可纠错报价格
7. 微信一键登录（wx.login），仅获取 openid，不做个人中心

## 技术架构

- **前端**：微信小程序原生 + 微信内置 map 组件（腾讯地图）
- **后端**：微信云开发（云数据库 + 云函数 + 云存储）
- **登录**：wx.login 获取 openid，静默登录

```
前端（小程序）              云开发（后端）
┌──────────────┐         ┌─────────────────┐
│ 地图视图      │         │ 云数据库          │
│ 搜索组件      │  call   │  · parking_lots  │
│ 榜单面板      │ ──────> │  · votes         │
│ 详情卡片      │         │  · users         │
│ 纠错表单      │         │  · price_reports │
└──────────────┘         ├─────────────────┤
                          │ 云函数            │
                          │  · searchParking │
                          │  · voteParking   │
                          │  · reportPrice   │
                          │  · getRanking    │
                          └─────────────────┘
```

## 数据模型

### parking_lots
| 字段 | 类型 | 说明 |
|------|------|------|
| _id | string | 自动生成 |
| name | string | 停车场名称 |
| city | string | 城市代码，如 "guangzhou" |
| location | GeoPoint | 经纬度 |
| address | string | 地址 |
| hourly_rate | number | 每小时价格（元） |
| daily_cap | number | 全天封顶价（元） |
| capacity | number | 约车位数 |
| up_votes | number | 推荐数 |
| down_votes | number | 不推荐数 |
| created_at | date | 创建时间 |
| updated_at | date | 更新时间 |

### votes
| 字段 | 类型 | 说明 |
|------|------|------|
| _id | string | 自动生成 |
| user_id | string | 关联 users._id |
| parking_id | string | 关联 parking_lots._id |
| vote_type | string | "up" 或 "down" |
| created_at | date | 投票时间 |

### price_reports
| 字段 | 类型 | 说明 |
|------|------|------|
| _id | string | 自动生成 |
| user_id | string | 关联 users._id |
| parking_id | string | 关联 parking_lots._id |
| reported_rate | number | 用户报告的价格 |
| status | string | "pending" / "approved" / "rejected" |
| created_at | date | 上报时间 |

### users
| 字段 | 类型 | 说明 |
|------|------|------|
| _id | string | 自动生成 |
| openid | string | 微信 openid |
| created_at | date | 注册时间 |

## 云函数

| 函数名 | 触发方式 | 功能 |
|--------|---------|------|
| searchParking | HTTP 调用 | 根据目的地坐标，查询周边 N 公里停车场，按价格排序 |
| voteParking | HTTP 调用 | 用户点赞/拉踩，更新 parking_lots 计数 |
| reportPrice | HTTP 调用 | 用户提交纠错价格，写入 price_reports |
| getRanking | HTTP 调用 | 查询当前区域 top N 好评停车场 |

## 页面结构

| 页面路径 | 功能 |
|----------|------|
| pages/map/map | 主页面：地图 + 搜索 + 榜单 + 详情弹窗 |
| pages/report/report | 纠错页：价格上报表单（从详情卡片跳转） |

## UI 设计要点

- **设计理念**："城市夜行" — 地图为画布，UI 浮层为毛玻璃质感
- **主色调**：emerald green (#10B981) + warm amber (#F59E0B) + slate gray
- **价格标记**：绿色(≤4元) / 橙色(5-7元) / 红色(≥8元)
- **点赞符号**：统一使用 SVG 拇指图标，上下排列（图标在上，数字在下），灰色未激活态，点击后绿色填充
- **榜单面板**：右上角白色毛玻璃，无标题，直接排名+名称+点赞数
- **搜索框**：底部居中，毛玻璃材质

## 数据策略

- **冷启动**：手动采集 + 爬取广州核心商圈停车场数据（约 50-100 条），灌入云数据库
- **社区维护**：通过点赞/拉踩纠错机制，用户参与数据更新
- **多城市预留**：parking_lots.city 字段支持城市维度，第一期仅 "guangzhou"

## 不做的

- 用户个人中心、收藏、历史记录（MVP 不做）
- 导航功能（调起微信地图导航即可）
- 实时车位余量（数据源不可得）
- 支付/预约停车位
- 管理后台（初期直接操作云数据库）
