# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 项目概述

「广州停车助手」微信小程序 — 帮助用户在地图上查看广州停车场收费情况，比较价格，找到便宜停车场。解决现有地图应用不标注停车费信息的痛点。

## 技术栈

| 层 | 选型 |
|---|------|
| 前端 | 微信小程序原生 |
| 地图 | 微信内置 map 组件（腾讯地图） |
| 后端 | 微信云开发（云数据库 + 云函数） |
| 登录 | wx.login 静默登录 |

## 架构

```
小程序前端 (pages/map, pages/report)
      │
      ▼  wx.cloud.callFunction()
云函数 (searchParking, voteParking, reportPrice, getRanking)
      │
      ▼
云数据库 (parking_lots, votes, price_reports, users)
```

## 关键文件

- 设计文档：`docs/superpowers/specs/2026-05-19-guangzhou-parking-assistant-design.md`

## 开发环境

- 微信开发者工具（IDE）
- 需要开通微信云开发环境
- 小程序 appid 在 `project.config.json` 中配置

## 搜索工具优先级

当需要搜索互联网信息时，按以下优先级使用工具：

1. **tavily-search skill**（首选）— 通过 `tvly search` 命令搜索，结果经 LLM 优化
2. **agent-reach skill** — 多平台社交媒体搜索（小红书、抖音、微博等）
3. **WebSearch / WebFetch**（备选）— 仅在 tvly 无法满足需求时使用

使用 tvly 前确保 PATH 包含 `~/.local/bin`。

## 注意事项

- 所有对话使用中文
- 数据先覆盖广州核心商圈（50-100 条），架构预留多城市扩张（`parking_lots.city` 字段）
- MVP 不做个人中心、收藏、导航、实时车位
