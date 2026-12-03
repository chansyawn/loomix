# 网站应用

> **维护范围** 开发入口、页面接入方式或资源加载与排障流程变化时，更新本文。

## 本地开发

按[根 README](../../README.md#本地开发)安装依赖、准备资源并启动网站。日常在仓库根目录运行 `vp run website#test` 执行非 UI 测试，加 `watch` 可持续监听。用 `vp run website#build` 构建网站，页面交互通过人工验收。

## 接入列表或详情页

- 在 [features](src/features/) 下按领域组织查询和展示，由 [routes](src/routes/) 接入路由。路由树自动生成。
- 新列表向[共享列表](src/features/list-page/)提供查询结果、筛选控件、表格列和卡片内容。
- 详情页使用[共享详情组件](src/features/detail-page/)。
- 玩法专题使用顶层路由，在[导航分组](src/features/layout/navigation.ts)登记。
- 为公开入口在路由的 `head` 中维护独立标题和描述，通过[共享 SEO 函数](src/infrastructure/seo/head.ts)生成规范 URL。希望搜索引擎收录该入口时，在 [sitemap 清单](src/infrastructure/seo/sitemap.ts)登记规范路径，并检查初始 HTML 的 `canonical` 与 sitemap 一致。

## 数据与资源

首页 App 与 widget 在[桌面目录](src/features/home/desktop-items.ts)注册。在[桌面布局](src/features/home/desktop-layout.ts)的每档 `slots` 中按显示顺序添加或移动入口，并为 widget 指定占格。

[资源读取器](src/infrastructure/resources.ts)按资源清单校验并加载数据。

数据或图片加载失败时，先按[根 README](../../README.md#环境配置)确认资源地址，再按[发布契约检查](docs/release-checks.md#运行方式)验证对应版本。
