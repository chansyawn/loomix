# 网站应用

> **维护范围** 开发入口、代码与样式归属、页面接入、多语言或资源加载与排障流程变化时，更新本文。

## 本地开发

按[根 README](../../README.md#本地开发)安装依赖、准备资源并启动网站。仓库根目录运行 `vp run website#test` 执行非 UI 测试，`vp run website#build` 构建网站。页面交互通过人工验收。

## 代码与样式归属

[app](src/app/) 组装根文档、全局样式和 Provider。[routes](src/routes/) 接入 URL、加载器和 HTTP 入口，路由树自动生成。[features](src/features/) 按功能维护数据、页面和样式，跨功能复用的组件由提供方维护。[ui](src/ui/) 提供基础组件。

全站配色、字体和圆角在[全局样式入口](src/app/styles.css)维护。功能专属样式与页面放在一起，需要参与全局样式编译时由全局入口导入。

## 接入列表或详情页

1. 按[网站开发约定](../../AGENTS.md#网站开发)确定路径和目录。按需在[站点导航](src/features/site-shell/navigation.ts)、[工具导航](src/features/site-shell/tools-navigation.ts)或[首页桌面](src/features/home/desktop-items.ts)登记入口。站内链接直接使用当前路由。
2. 新列表向[共享列表](src/features/wiki-pages/list-page/)提供查询结果、筛选控件、表格列和卡片内容。带分类页签和多选筛选器的图鉴列表复用[图鉴列表](src/features/omnidex/list.tsx)，加载态和正文共用同一份展示配置。结构化查询与详情链接共用[筛选策略](docs/filter-policy.md)。
3. 详情页使用[共享详情布局](src/features/wiki-pages/detail-page/)。参照[图鉴详情](src/routes/omnidex_.$id.tsx)在 `staticData` 中声明菜单选中项和返回链接，由加载器提供标题。内容间跳转复用[关联链接](src/features/entry-relations/links.tsx)，跨详情保留最初的列表来源。新增列表时检查[来源路径](src/features/entry-relations/list-origin.ts)，直接访问详情时提供默认返回入口。
4. 在公开入口的 `head` 中提供本地化标题和描述，用[共享 SEO 函数](src/features/site-seo/head.ts)生成规范 URL。要让搜索引擎收录的入口还需登记到[站点地图](src/features/site-seo/sitemap.ts)，核对初始 HTML 的 `canonical` 与站点地图一致。

[站点布局](src/features/site-shell/site-layout.tsx)负责导航、安全区和页面滚动。列表与工具共用[页面框架](src/features/wiki-pages/page-frame.tsx)和[页签](src/features/wiki-pages/page-tabs.tsx)。默认让内容随页面滚动，仅在表格或操作面板需要独立滚动时使用 `fill` 占满可用高度。列表查询变化时，卡片回到页首，表格只重置纵向位置。前进和后退时沿用路由的位置恢复。

详情目录只用于页内定位。把归属、来源和对应款等直接关系放在概览，配方与用途保留各自的业务信息，同系列等浏览入口在正文末尾复用[成员网格](src/features/omnidex/entry-detail/relation-fields.tsx)。按关系决定展示位置，避免同一物品在不同玩法中的用途被全局去重误删。

支持名称搜索的路由用 [withNameSearch](src/features/name-search/matcher.ts) 并行准备页面数据与当前语言的搜索能力。全站搜索在打开时准备。拼音分包加载失败时仍可搜索普通文本。列表别名随资源投影提供，避免单独下载全站索引。

路由加载态应能在页面分包到达前显示。`pendingComponent` 与正文共享布局和尺寸，避免引入完整业务页面和仅正文需要的交互逻辑。列表复用[列表加载态](src/features/wiki-pages/list-page/loading.tsx)，详情复用[详情布局](src/features/wiki-pages/detail-page/layout.tsx)，工具页复用页面框架。无数据、加载失败和页面不存在使用[公共页面状态](src/features/wiki-pages/page-states.tsx)。

## 多语言

- 添加文案前先核对使用场景。同一简中文本在不同场景可能对应不同译法。游戏界面已有的固定文案按[客户端固定文案](../../tools/extraction/README.md#客户端固定文案)同步，不直接修改 [messages/client](messages/client/)。
- 网站自有文案在 [messages](messages/) 下按[界面语言](src/features/localization/locales.ts)维护同名消息。把变量作为具名参数传入完整句子，让各语言决定语序、单位与空格。[Paraglide 配置](paraglide.config.ts)在编译前检查来源冲突、缺译和参数一致性。
- 站名取意于「种星人的手帐」，中文简作「种星手帐」。新增语言时，先从客户端核对当地玩家称谓（可查 1.0.0 版 TextMap 的 `294746520`「种星人默认头像」），再按当地习惯表达「手帐」。完整站名属于网站自有文案，`site_name` 与 `site_title` 中的品牌名保持一致。
- 组件或函数在使用时读取消息，资料投影在目标语言上下文中运行。切换语言时检查页面文案、列表筛选和详情链接，避免复用上一种语言的结果。
- [路由器](src/router.tsx)处理语言前缀，[服务端](src/server.ts)通过 Paraglide 为无前缀导航协商语言。分享指定语言的页面时保留前缀。安装名称与启动地址由[对应语言的应用清单](src/features/install-app/manifest.ts)提供。

## 数据与资源

图鉴列表从[共用索引](src/features/omnidex/data/indexes.ts)投影页面数据。[图鉴索引](src/features/omnidex/data/omnidex.ts)决定可浏览条目，不能把整个物品目录直接当作列表。

新增资料入口时，在[派生文档清单](../../packages/schema/src/website-resources/views.ts)登记逻辑路径，在[打包投影](scripts/resource-views/derive.ts)生成正文。页面通过[网站资料读取器](src/features/resources/views.ts)按逻辑路径加载。读取器负责界面语言到资源语言的映射、分片定位与缓存，详情调用方只需提供条目 ID。

资料结构变更见[共享数据契约](../../packages/schema/README.md#资料集图片与发布)。数据或图片加载失败时，先按[根 README](../../README.md#环境配置)确认资源地址，再按[发布契约检查](docs/release-checks.md#运行方式)验证对应版本。
