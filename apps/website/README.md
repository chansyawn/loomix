# 网站应用

> **维护范围** 开发入口、代码与样式归属、页面接入、多语言或资源加载与排障流程变化时，更新本文。

## 本地开发

按[根 README](../../README.md#本地开发)安装依赖、准备资源并启动网站。仓库根目录运行 `vp run website#test` 执行非 UI 测试，`vp run website#build` 构建网站。页面交互通过人工验收。

开发服务器启动后，访问 [设计系统](http://localhost:3250/zh-hans/dev/design) 查看当前主题、基础组件和业务组件。可复制页签地址，用侧栏切换语言和明暗模式。此路由仅在开发环境注册，验收方式见[网站视觉设计](DESIGN.md#设计验收)。

## 代码与样式归属

[app](src/app/) 组装根文档、全局样式和 Provider。[routes](src/routes/) 接入 URL、加载器和 HTTP 入口，路由树自动生成。[ui](src/ui/) 提供基础组件。

`/assets/` 仅供带内容哈希的构建产物长期缓存。需要固定网址的文件放在 `public/` 的其他路径。

站点标志和浏览器标签图标共用 [Logo 母版](public/logo.svg)。修改后在仓库根目录运行 `vp run website#generate-icons`，将生成的分享和安装图标 PNG 一并提交。

公开页面通过 HTTP `Link` 和 HTML `<link>` 指向网站的英文 `/README.md`。它由[资料集文档生成器](scripts/dataset-documents.ts)随 `/datasets.json` 和 `/datasets/schema.json` 一起生成，独立于仓库根 README。调整数据授权时同步核对[网站声明](src/features/site-info/site-notice.tsx)。修改爬虫策略后检查线上 `/robots.txt`，确认边缘配置没有覆盖仓库中的声明。

通用说明在 [Markdown 模板](scripts/templates/README.md) 中维护，版本信息、语言下载列表和[领域说明](../../packages/schema/src/dataset/json-schema.ts)自动填入。下载链接使用索引中的 `url`，跟随当前网站版本。需要复现结果时，保存同一版本的索引和 Schema，使用 `versionUrl` 下载并按 `sha256` 校验。

[wiki-pages](src/features/wiki-pages/) 提供共享页面布局和交互。[features](src/features/) 下的各功能负责自己的数据、展示内容和业务规则。

全站样式由[全局样式入口](src/app/styles.css)编译。功能专属样式与页面放在一起。界面取舍、共享组件选择和人工验收见[网站视觉设计](DESIGN.md)。

## 页面接入

### 路由与布局

按 [Agent 协作约定](../../AGENTS.md#网站开发)确定路径和目录。按需在[站点导航](src/features/site-shell/navigation.ts)、[工具导航](src/features/site-shell/tools-navigation.ts)或[首页桌面](src/features/home/desktop-items.ts)登记入口。

公开静态入口在[页面清单](src/features/site-seo/pages.ts)中登记路径和渲染方式，在[页面元信息](src/features/site-seo/head.ts)中维护本地化标题和描述，路由使用 `staticPageHead`。新增动态详情时，在服务端加载可序列化的详情数据，核对初始 HTML 的正文和 `canonical`，并检查[分语言站点地图](src/features/site-seo/sitemap.ts)只列出实际可访问的独立页面。Search Console 只需提交根索引 `/sitemap.xml`。

构建时从绑定的资料版本生成静态站点地图并预渲染公共入口。远程构建需要能访问资源发布域名。若[站点索引](scripts/site-index.ts)校验失败，先核对发布清单和对应语言的资源文件，修复后重新构建。

新路由默认使用 SSR。仅依赖语言和绑定资料版本的公共页面可在页面清单中标为 `prerender`。页面若需要按时间或用户生成首屏，使用 `ssr`。[预渲染文件](src/features/site-seo/prerender.ts)由 Worker 按请求选取，避免静态资源按路径匹配时忽略查询参数。用生产构建预览分别直开默认地址和带筛选条件的地址，确认初始正文与 URL 一致。

本地偏好和设备环境只影响展示时，保持服务端和浏览器首次渲染的结构一致。优先用 CSS 适配，依赖本地存储或平台信息的状态由[根文档](src/app/root-document.tsx)在首次绘制前初始化。验收时延迟客户端脚本加载，对照接管前后的图标、文字和布局。

[站点布局](src/features/site-shell/site-layout.tsx)负责导航、安全区和页面滚动。列表与工具共用[页面框架](src/features/wiki-pages/page-frame.tsx)和[页签](src/features/wiki-pages/page-tabs.tsx)。默认让内容随页面滚动。表格由[列表页](src/features/wiki-pages/list-page/page.tsx)选用 `wide`，让表头和首列相对同一个页面滚动区域定位。需要独立滚动的工具面板使用 `fill` 占满可用高度。

`pendingComponent` 应能在页面分包到达前显示。复用[列表加载态](src/features/wiki-pages/list-page/loading.tsx)、[详情布局](src/features/wiki-pages/detail-page/layout.tsx)或工具页框架，与正文共享尺寸配置，避免引入完整业务页面。无数据、加载失败和页面不存在使用[公共页面状态](src/features/wiki-pages/page-states.tsx)。

### 列表与详情

向[共享列表](src/features/wiki-pages/list-page/)提供筛选控件、表格列和卡片内容。卡片和表格共用查询结果。带分类页签和多选筛选器的图鉴列表复用[图鉴列表](src/features/omnidex/list.tsx)。

列表与工具页通过 [loadPageView 和 usePageView](src/features/resources/page-view.ts) 加载和读取完整资料。服务端输出首屏正文、总数和资料预加载链接，水合时只传递资料路径。浏览器并行加载同一版本的 JSON 与脚本，资料就绪后接管已有页面，后续导航复用资料缓存。页面标题等需要在路由 `head` 中访问的少量字段可随加载结果单独传递。不要将完整资料再放入其他加载结果字段。

虚拟列表在服务端和浏览器首次渲染时使用相同的首屏范围，测量后再按实际容器滚动。验收时直接打开带筛选条件的地址，核对初始 HTML 中的结果和水合后的滚动、布局切换。慢网下检查接管前输入的搜索词是否自动生效，阻断资料请求后检查重试是否恢复。

参照[图鉴详情](src/routes/omnidex_.$id.tsx)在 `staticData` 中声明菜单选中项和返回链接，由加载器提供标题。从列表或工具进入详情、再跳转到关联详情时，复用[关联链接](src/features/entry-relations/links.tsx)，让面包屑返回最初的列表或工具。新增入口时检查[来源路径](src/features/entry-relations/list-origin.ts)，为直接访问详情的用户提供默认返回入口。

目录只用于页内定位。配方、获取和用途即使指向同一物品也可能表达不同关系，按业务语义去重。

### 搜索与阅读状态

名称搜索统一使用 `q` 参数和共享搜索框。中文页面直达拼音查询时，路由与水合流程按[匹配规则](src/features/name-search/matcher.ts)准备拼音能力，普通浏览无需等待。列表别名随页面资料提供，避免下载全站索引。全站搜索在打开时准备。

- 需要分享或直接访问的查询条件与章节目标放入 URL，省略默认值和空条件。
- 查询参数按当前路由和页签的定义读写，改名或调整格式时无需兼容旧写法。未知字段和无效值直接丢弃，多选只移除无效项。按当前页签的完整选项判断筛选值是否有效，合法的筛选组合即使没有匹配结果也要保留。
- 图鉴的内容页签 `view`、展示方式 `layout`、筛选、排序和地图定位由 URL 决定。加载占位和正文共用路由解析出的默认值，确保直达和刷新时首屏一致。[列表](src/features/wiki-pages/list-page/layout.ts)默认展示卡片，[星海](src/features/starsea/search.ts)默认展示地图。
- 工具链接保留复现结果所需的输入。配肥保留种植等级和原料用量，染发保留查法和有序花材。连续调整时[替换当前记录并保持滚动位置](src/features/wiki-pages/tool-navigation.ts)，内部搜索、排序、编辑位置和浮层开关留在页面内。
- 前进和后退时由路由恢复滚动位置。详情内部的搜索词、展开项和图谱视野等临时状态通过[阅读状态](src/features/wiki-pages/detail-page/reading-state.ts)按浏览记录在内存中恢复，刷新后不保证保留。

## 多语言

- 添加文案前先核对使用场景。同一简中文本在不同场景可能对应不同译法。游戏界面已有的固定文案按[客户端固定文案](../../tools/extraction/README.md#客户端固定文案)同步，不直接修改 [messages/client](messages/client/)。
- 网站自有文案在 [messages](messages/) 下按[界面语言](src/features/localization/locales.ts)维护同名消息。把变量作为具名参数传入完整句子，让各语言决定语序、单位与空格。
- 修改文案后运行 `vp run website#check-i18n` 检查来源、缺译和参数。该检查已纳入 `vp run ready` 和部署验证。开发时热更新成功不代表翻译完整。
- 清理文案时用 `vp run website#audit-unused-messages` 查找未使用的消息。分析不完整时工具会保留诊断并跳过未使用判定，需核对源码引用后再删除。
- 站名取意于「种星人的手帐」，中文简作「种星手帐」。新增语言时，先从客户端核对当地玩家称谓（可查 1.0.0 版 TextMap 的 `294746520`「种星人默认头像」），再按当地习惯表达「手帐」。完整站名属于网站自有文案，`site_name` 与 `site_title` 中的品牌名保持一致。
- 组件或函数在使用时读取消息，资料投影在目标语言上下文中运行。切换语言时检查页面文案、列表筛选和详情链接，避免复用上一种语言的结果。
- [路由器](src/router.tsx)处理语言前缀，[服务端](src/server.ts)通过 Paraglide 为无前缀导航协商语言。分享指定语言的页面时保留前缀。安装名称与启动地址由[对应语言的应用清单](src/features/install-app/manifest.ts)提供。

## 数据与资源

图鉴列表从[共用索引](src/features/omnidex/data/indexes.ts)投影页面数据。[「全部」页](src/features/omnidex/data/omnidex.ts)收录所有正式物品，不含集合和仅供引用物品。

新增资料入口时，在[派生文档清单](../../packages/schema/src/website-resources/views.ts)登记逻辑路径，在[打包投影](scripts/resource-views/derive.ts)生成正文。页面通过[网站资料读取器](src/features/resources/views.ts)按逻辑路径加载。读取器负责界面语言到资源语言的映射、分片定位与缓存，详情调用方只需提供条目 ID。

资料结构变更见[共享数据契约](../../packages/schema/README.md#资料集图片与发布)。资料或图片加载失败时，先按[根 README](../../README.md#环境配置)确认资源地址。

### 发布契约检查

在仓库根目录运行 `vp run website#verify-contracts`，逐语言验证本地资源是否满足网站对可见性、分组和命名的假设。失败时按报告中的语言和数据位置核对来源。复核已发布版本时按[网站资源管理](../../tools/resources/README.md#校验与发布)操作。

新增检查时在[检查目录](scripts/release-checks/checks/)实现并[注册](scripts/release-checks/index.ts)。关键预期应独立于生产配置，避免配置错误被同一套判断放过。测试覆盖有效和失败样例。
