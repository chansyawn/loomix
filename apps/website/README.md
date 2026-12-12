# 网站应用

> **维护范围** 开发入口、代码与样式归属、页面接入方式或资源加载与排障流程变化时，更新本文。

## 本地开发

按[根 README](../../README.md#本地开发)安装依赖、准备资源并启动网站。日常在仓库根目录运行 `vp run website#test` 执行非 UI 测试，加 `watch` 可持续监听。用 `vp run website#build` 构建网站，页面交互通过人工验收。

## 代码与样式归属

[app](src/app/) 组装根文档、全局样式和 Provider。[routes](src/routes/) 接入 URL、加载器和 HTTP 入口，路由树自动生成。[features](src/features/) 按功能维护数据、页面和样式，跨功能复用的组件由提供方维护。[ui](src/ui/) 提供基础组件。

全站配色、字体和圆角在[全局样式入口](src/app/styles.css)维护。图鉴品阶、友邻故事插图等功能专属样式放在对应的 `features/` 目录。需要参与全局样式编译时，由全局样式入口导入。

## 接入列表或详情页

- 独立功能使用一级路由和同名的 `features/<功能>/` 目录。菜单分组在[站点导航](src/features/site-shell/navigation.ts)和[工具导航](src/features/site-shell/tools-navigation.ts)中维护。语言前缀由本地化层添加。
- [旧路由迁移](src/legacy-redirect.ts)使用 `308`，保留已有的语言前缀和查询参数。无语言前缀的导航由 Paraglide 在新路径上协商语言并返回 `307`。站内链接、分享地址和站点地图只使用新路由。
- [物品目录](../../packages/schema/src/catalog/)保留仅供引用物品。[图鉴索引](src/features/omnidex/data/omnidex.ts)为「全部」页 `/omnidex` 和条目详情 `/omnidex/$id` 提供可浏览条目。分类页 `/furniture`、`/plants`、`/creatures`、`/clothing`、`/dishes`、`/miscellaneous` 从[共用索引](src/features/omnidex/data/indexes.ts)投影各自需要的数据。食材归入菜肴，友邻服饰归入服饰。
- 新列表向[共享列表](src/features/wiki-pages/list-page/)提供查询结果、筛选控件、表格列和卡片内容。详情页向[共享详情布局](src/features/wiki-pages/detail-page/)提供字段和章节。参照[图鉴详情路由](src/routes/omnidex_.$id.tsx)在 `staticData` 中声明菜单选中项和返回链接，由 loader 提供标题。比如[星屿详情](src/routes/islets.$id.tsx)使用 `/islets/$id`，返回 `/starsea` 并保留筛选。
- 商店入口 `/shops` 打开默认店铺，分享店铺或物品价格时使用 `/shops/$shopSlug`。详情报价的货币图标通过 `q` 将物品名带到商店搜索框。类别 `category`、格连商店的购买报价筛选 `quote` 和友邻衣橱的款式 `wearer` 随店铺链接分享。[商店路由映射](src/features/shops/location.ts) · [商店查询参数](src/features/shops/query.ts)
- 商店表格和图鉴详情复用[报价组件](src/features/shops/purchase-quotes.tsx)与[回收价格组件](src/features/shops/price-values.tsx)。[卡片报价](src/features/omnidex/entry-detail/card-data.ts)按物品 ID 读取，也向[烹饪配方](src/features/dishes/recipe-slots.tsx)提供食材的格连商店回收价。支付道具详情用「适用商店」链接到相应商店。
- 为公开入口在路由的 `head` 中维护独立标题和描述，通过[共享 SEO 函数](src/features/site-seo/head.ts)生成规范 URL。希望搜索引擎收录该入口时，在 [sitemap 清单](src/features/site-seo/sitemap.ts)登记规范路径，并检查初始 HTML 的 `canonical` 与 sitemap 一致。

## 数据与资源

首页入口在[桌面目录](src/features/home/desktop-items.ts)中按显示顺序组织。桌面组件和活动卡片的布局由[桌面网格样式](src/features/home/desktop-grid.module.css)控制。

[网站资料读取器](src/features/resources/views.ts)按资源版本、语言和逻辑路径加载派生文档。每种语言的根目录保留 `dataset.json` 和 `search-index.json`，其余文档按功能归档。

| 用途           | 相对语言目录的路径                                                                              |
| -------------- | ----------------------------------------------------------------------------------------------- |
| 入口数据       | `<功能>/index.json`，例如 `omnidex/index.json`、`starsea/index.json` 和 `fertilizer/index.json` |
| 按页签加载     | `clothing/<页签>.json`、`plants/<页签>.json`、`dishes/<页签>.json`                              |
| 万象收藏详情   | `omnidex/details/<分片起始 ID>.json`                                                            |
| 独立详情       | `neighbors`、`islets`、`vignettes` 下的 `details/<ID>.json`                                     |
| 商店与首页生日 | `shops/<店铺标识>.json`、`home/birthdays.json`                                                  |

万象收藏详情页 `/omnidex/$id` 仍按条目 ID 读取 `omnidex/details/<ID>`。[打包器](scripts/resource-views/files.ts)对各语言独立分片，按数字 ID 升序将详情写入紧凑 JSON 数组，目标为 128 KiB。大小按未压缩的 UTF-8 字节计算，计入数组括号和逗号。加入下一条会超出目标时另起一片，单条超出目标时独占一片。

构建时从网站资源清单提取各语言的[分片起始 ID](../../packages/schema/src/website-resources/omnidex-shards.ts)并注入网站。直达详情时读取器在当前语言中查找不大于条目 ID 的最大起始 ID，直接请求对应文件。同片请求共享缓存，按需解码目标条目。条目不存在时显示未找到，分片加载或解码失败时可重试。

家具、生物和杂物在同一份入口数据中提供各页签共用的条目和关联关系。新增页面资料入口时，在[派生文档清单](../../packages/schema/src/website-resources/views.ts)登记路径，并在[打包投影](scripts/resource-views/derive.ts)生成正文。安装和发布时复核文件完整性。

网站只读取当前代码声明的资源格式。升级格式后需要重新打包并安装本地资源，生产构建需要按[资源更新流程](../../DEPLOYMENT.md#资源更新流程)切换到对应的公开版本。

数据或图片加载失败时，先按[根 README](../../README.md#环境配置)确认资源地址，再按[发布契约检查](docs/release-checks.md#运行方式)验证对应版本。

### 多语言

客户端固定文案由[已核对的映射](../../tools/extraction/src/resource-package/localization/message-sources.ts)生成到 [`messages/client/`](messages/client/)，随代码提交。更新方式见[客户端固定文案](../../tools/extraction/README.md#客户端固定文案)。网站独有的操作提示、搜索说明、页面摘要及完整句子在 `messages/<语言>.json` 中维护四语译文。选择来源时核对使用场景，同一简中文本可能对应多种英文或日文译法。

依赖安装、网站构建与资料投影使用同一套 Paraglide 消息。编译前检查两类消息的键冲突、缺译和参数一致性。生物尺寸使用数值范围作为参数，单位与空格由客户端模板决定。用含四种语言的网站资源包启动开发服务器，可直接访问 `/zh-hans`、`/zh-hant`、`/en` 或 `/ja`。无前缀入口按语言偏好临时跳转，跨语言分享使用带前缀的地址。

简中界面 `zh-Hans` 对应资源目录 `zh-CN`，其余目录沿用 `zh-Hant`、`en`、`ja`。每种语言有独立的资料集、搜索索引及页面文档。生成文档时在各自语言上下文中执行投影。界面消息在使用时读取，带参数的提示按完整句翻译，避免在模块初始化时固定语言。

结构化筛选在切换语言时保留选择。列表、详情链接和图标使用同一身份值，规则见[标签筛选策略](docs/tag-filter-policy.md)。自由搜索保留输入，命中取决于当前语言的名称及别名。

PWA 清单由 `/<语言前缀>/manifest.webmanifest` 动态提供，安装名称与启动首页跟随清单语言。
