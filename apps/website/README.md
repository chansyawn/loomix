# 网站应用

> **维护范围** 开发入口、代码与样式归属、页面接入方式或资源加载与排障流程变化时，更新本文。

## 本地开发

按[根 README](../../README.md#本地开发)安装依赖、准备资源并启动网站。日常在仓库根目录运行 `vp run website#test` 执行非 UI 测试，加 `watch` 可持续监听。用 `vp run website#build` 构建网站，页面交互通过人工验收。

## 代码与样式归属

[app](src/app/) 组装根文档、全局样式和 Provider。[routes](src/routes/) 接入 URL、加载器和 HTTP 入口，路由树自动生成。[features](src/features/) 按功能维护数据、页面和样式，跨功能复用的组件由提供方维护。[ui](src/ui/) 提供基础组件。

全站配色、字体和圆角在[全局样式入口](src/app/styles.css)维护。图鉴品阶、友邻故事插图等功能专属样式放在对应的 `features/` 目录。需要参与全局样式编译时，由全局样式入口导入。

## 接入列表或详情页

- 图鉴分类从[共用索引](src/features/omnidex/data/indexes.ts)构建各自的页面数据。「全部」页位于 [browse](src/features/omnidex/browse/)，物品详情在 [entry-detail](src/features/omnidex/entry-detail/) 按条目类型组装。
- 新列表向[共享列表](src/features/wiki-pages/list-page/)提供查询结果、筛选控件、表格列和卡片内容。详情页向[共享详情布局](src/features/wiki-pages/detail-page/)提供字段和章节，并在路由提供面包屑标题、返回链接和对应列表入口。页眉和侧栏通过[路由导航契约](src/features/site-shell/navigation.ts)读取这些信息。参照[图鉴详情路由](src/routes/catalog_.$id.tsx)在 `staticData` 中声明返回链接，由 loader 提供标题。
- 玩法工具使用顶层路由，在[工具导航](src/features/tools/navigation.ts)登记。
- 商店入口 `/shops` 打开默认店铺，分享店铺或物品价格时使用 `/shops/$shopSlug`。详情报价的货币图标通过 `q` 将物品名带到商店搜索框。类别 `category`、格连商店的购买报价筛选 `quote` 和友邻衣橱的款式 `wearer` 随店铺链接分享。[商店路由映射](src/features/shops/location.ts) · [商店查询参数](src/features/shops/query.ts)
- 商店表格和图鉴详情复用[报价组件](src/features/shops/purchase-quotes.tsx)与[回收价格组件](src/features/shops/price-values.tsx)。[卡片报价](src/features/omnidex/entry-detail/card-price-data.ts)按物品 ID 读取，也向[烹饪配方](src/features/omnidex/dishes/recipe-slots.tsx)提供食材的格连商店回收价。支付道具详情用「适用商店」链接到相应商店。
- 为公开入口在路由的 `head` 中维护独立标题和描述，通过[共享 SEO 函数](src/features/site-seo/head.ts)生成规范 URL。希望搜索引擎收录该入口时，在 [sitemap 清单](src/features/site-seo/sitemap.ts)登记规范路径，并检查初始 HTML 的 `canonical` 与 sitemap 一致。

## 数据与资源

首页入口在[桌面目录](src/features/home/desktop-items.ts)中按显示顺序组织。桌面组件和活动卡片的布局由[桌面网格样式](src/features/home/desktop-grid.module.css)控制。

[网站资料读取器](src/features/resources/views.ts)按已绑定的资源版本、语言和逻辑路径加载派生文档。独立详情使用 `details/<类别>/<ID>.json`，列表按入口或活动页签取数，搜索打开时单独加载索引。新增页面资料入口时，在[派生文档清单](../../packages/schema/src/website-resources/views.ts)登记路径，并在[打包投影](scripts/resource-views/derive.ts)生成正文。资源包的完整性由安装和发布流程复核。

网站只读取当前代码声明的资源格式。升级格式后需要重新打包并安装本地资源，生产构建需要按[资源更新流程](../../DEPLOYMENT.md#资源更新流程)切换到对应的公开版本。

数据或图片加载失败时，先按[根 README](../../README.md#环境配置)确认资源地址，再按[发布契约检查](docs/release-checks.md#运行方式)验证对应版本。

### 多语言

界面译文位于 [`messages/`](messages/)，依赖安装和网站构建时会生成 Paraglide 消息函数。新增可见文字时同步更新四份消息目录。用含四种语言的网站资源包启动开发服务器，可直接访问 `/zh-hans`、`/zh-hant`、`/en` 或 `/ja`。无前缀入口按语言偏好临时跳转，跨语言分享使用带前缀的地址。

简中界面 `zh-Hans` 对应资源目录 `zh-CN`，其余目录沿用 `zh-Hant`、`en`、`ja`。每种语言有独立的资料集、搜索索引及页面文档。生成文档时在各自语言上下文中执行投影。界面消息在使用时读取，带参数的提示按完整句翻译，避免在模块初始化时固定语言。

结构化筛选在切换语言时保留选择。列表、详情链接和图标使用同一身份值，规则见[标签筛选策略](docs/tag-filter-policy.md)。自由搜索保留输入，命中取决于当前语言的名称及别名。

PWA 清单由 `/<语言前缀>/manifest.webmanifest` 动态提供，安装名称与启动首页跟随清单语言。
