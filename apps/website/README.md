# 网站应用

> **维护范围** 开发入口、页面接入方式或资源加载与排障流程变化时，更新本文。

## 本地开发

按[根 README](../../README.md#本地开发)安装依赖、准备资源并启动网站。日常在仓库根目录运行 `vp run website#test` 执行非 UI 测试，加 `watch` 可持续监听。用 `vp run website#build` 构建网站，页面交互通过人工验收。

## 接入列表或详情页

- 在 [features](src/features/) 下按业务功能组织数据投影、查询和页面，由 [routes](src/routes/) 接入路由。路由树自动生成。
- 图鉴分类从[共用索引](src/features/omnidex/data/indexes.ts)构建各自的页面数据。「全部」页位于 [browse](src/features/omnidex/browse/)，物品详情在 [entry-detail](src/features/omnidex/entry-detail/) 按条目类型组装。
- 新列表向[共享列表](src/ui/list-page/)提供查询结果、筛选控件、表格列和卡片内容。详情页向[共享详情布局](src/ui/detail-page/)提供字段和章节。跨功能使用的业务组件放入 [ui/business](src/ui/business/)。
- 玩法专题使用顶层路由，在[专题导航](src/features/topics/navigation.ts)登记。
- 为公开入口在路由的 `head` 中维护独立标题和描述，通过[共享 SEO 函数](src/app/seo/head.ts)生成规范 URL。希望搜索引擎收录该入口时，在 [sitemap 清单](src/app/seo/sitemap.ts)登记规范路径，并检查初始 HTML 的 `canonical` 与 sitemap 一致。

## 数据与资源

首页入口在[桌面目录](src/features/home/desktop-items.ts)中按显示顺序组织。桌面组件和活动卡片的布局由[桌面网格样式](src/features/home/desktop-grid.module.css)控制。

[资源读取器](src/app/resources.ts)按资源清单校验并加载数据。

数据或图片加载失败时，先按[根 README](../../README.md#环境配置)确认资源地址，再按[发布契约检查](docs/release-checks.md#运行方式)验证对应版本。
