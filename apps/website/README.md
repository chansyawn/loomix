# 网站应用

> **维护范围** 网站开发、页面接入、翻译审校、资源加载与排障。跨页面的视觉选择和交互验收见[网站视觉设计](DESIGN.md)。

## 本地开发

按[贡献指南](../../CONTRIBUTING.md#本地开发)安装依赖、准备资源并启动网站。在仓库根目录运行 `vp run website#test` 执行非 UI 测试，`vp run website#build` 构建网站。页面交互按[设计验收](DESIGN.md#设计验收)人工复核。

本机对照首屏和水合结果时，安装本地资源后运行 `vp run website#build -- --mode local-resources`，再到 `apps/website` 运行 `vp preview --mode local-resources`。远程资源的跨域加载在 PR 预览中验收。

开发时从侧栏「开发」分组打开[设计系统](http://localhost:3250/zh-hans/dev/design)，使用网站组件与真实数据对照效果。通过顶栏目录定位章节，可复制[浮层](http://localhost:3250/zh-hans/dev/design?section=components#overlays)和[列表状态](http://localhost:3250/zh-hans/dev/design?section=patterns#list)等地址。用侧栏切换语言和主题。新增共享用法时优先更新[已有示例](src/features/dev/design/)。

[路由](src/router.tsx)仅在开发时注册。[生产构建](vite.config.ts)排除开发示例的样式来源并检查产物，`vp run website#verify-build` 核对站点地图。[PR 预览检查](scripts/verify-preview.ts)要求 `/zh-hans/dev/design` 直接返回 404。

## 代码与样式归属

- [app](src/app/) 组装根文档、全局样式和 Provider。[routes](src/routes/) 接入 URL、加载器和 HTTP 入口，路由树自动生成。
- [ui](src/ui/) 提供基础组件和共享样式，保持独立于业务。[wiki-pages](src/features/wiki-pages/) 共享页面布局和交互，各[功能](src/features/)就近维护数据、规则和专属样式。选择样式写法见[网站视觉设计](DESIGN.md#样式组织)。
- `/assets/` 仅存放带内容哈希的构建产物。固定网址的文件放在 `public/` 的其他路径。修改 [Logo 母版](public/logo.svg)后运行 `vp run website#generate-icons`，一并提交分享和安装图标。

### React 开发

- 手写 `import()` 按需加载 React 组件时，优先用 TanStack Router 的 `lazyRouteComponent`，与路由分包共用加载失败后的单次刷新机制。参照[全站搜索](src/features/global-search/trigger.tsx)。路由自动分包沿用框架默认行为。
- 默认依赖 React Compiler 自动记忆化，仅在有明确需求或性能测量依据时手动优化。修改[编译器配置](vite.config.ts)时查阅[插件文档](https://github.com/vitejs/vite-plugin-react/tree/main/packages/plugin-react#react-compiler)，运行 `vp check` 与 `vp run website#build`，并确认产物含自动记忆化代码。

### 公开数据说明

公开页面通过 HTTP `Link` 和 HTML `<link>` 指向网站英文 `/README.md`。[生成器](scripts/dataset-documents.ts)根据 [Markdown 模板](scripts/templates/README.md)、版本和[领域说明](../../packages/schema/src/dataset/json-schema.ts)生成该文档、`/datasets.json` 和 `/datasets/schema.json`。调整授权时同步核对[网站声明](src/features/site-info/site-notice.tsx)，修改爬虫策略后检查线上 `/robots.txt` 是否被边缘配置覆盖。

下载使用索引中的 `url`，跟随网站版本。复现结果时保存同一版本的索引与 Schema，使用 `versionUrl` 下载并按 `sha256` 校验。

## 页面接入

### 路由与布局

独立功能使用一级路由和同名的 `features/<功能>/` 目录。菜单分组与路由层级解耦，语言前缀交给本地化层。URL、筛选、关联和图标使用稳定标识，避免用译名作键。

在[主导航](src/features/site-shell/navigation.ts)、[万象收藏](src/features/omnidex/list-navigation.ts)或[谷地工具](src/features/site-shell/tools-navigation.ts)登记入口。分组内的站内页面放入 `items`，依赖区服的外链由 `externalItems` 提供。[首页](src/features/home/desktop-items.ts)沿用侧栏分组和顺序。新增入口时按[首页应用图标](../../.agents/skills/home-app-icons/SKILL.md)准备素材并[配置图标](src/features/site-shell/app-artwork.ts)。

- **静态入口**　在[页面清单](src/features/site-seo/pages.ts)登记路径与渲染方式，在[页面元信息](src/features/site-seo/head.ts)维护多语言标题和描述，路由使用 `staticPageHead`。默认 SSR。仅依赖语言和绑定资料版本的入口可选 `prerender`，依赖时间或用户的首屏使用 `ssr`。
- **动态详情**　服务端加载可序列化的数据，核对初始正文和 `canonical`。[分语言站点地图](src/features/site-seo/sitemap.ts)只列出实际可访问的独立页面。Search Console 只需提交根索引 `/sitemap.xml`。
- **生产构建**　按绑定版本生成站点地图和[预渲染文件](src/features/site-seo/prerender.ts)。Worker 按请求选取页面，保留查询参数的影响。远程构建须能访问资源发布域名。[站点索引](scripts/site-index.ts)失败时核对发布清单和对应语言文件。
- **首屏**　保持服务端和浏览器首次结构一致。展示偏好优先用 CSS，依赖本地存储或平台的信息由[根文档](src/app/root-document.tsx)在首次绘制前初始化。用生产预览直开默认与带筛选的地址，延迟脚本，对照初始 HTML 和接管后的布局、图标与查询结果。
- **滚动**　[站点布局](src/features/site-shell/site-layout.tsx)负责导航、安全区和页面滚动。列表与工具复用[页面框架](src/features/wiki-pages/page-frame.tsx)和[页签](src/features/wiki-pages/page-tabs.tsx)。默认随页滚动，表格用 `wide` 让表头和首列共用滚动区，独立滚动的工具面板用 `fill`。
- **加载**　`pendingComponent` 在页面分包到达前应可用。与正文共享[列表占位](src/features/wiki-pages/list-page/loading.tsx)、[详情布局](src/features/wiki-pages/detail-page/layout.tsx)或工具框架，避免引入完整页面。无数据、加载失败和页面不存在使用[公共页面状态](src/features/wiki-pages/page-states.tsx)。

### 列表与详情

[共享列表](src/features/wiki-pages/list-page/)接收筛选控件、表格列和卡片，两个视图共用查询结果。图鉴复用 [OmnidexResults](src/features/omnidex/list.tsx) 和[对应占位](src/features/omnidex/list-loading.tsx)，与正文共用列定义、默认值和条件计数。

列表和工具通过 [loadPageView 和 usePageView](src/features/resources/page-view.ts) 读取资料。服务端输出正文、总数和预加载链接，水合时只传资料路径。浏览器并行加载脚本和同版本 JSON，就绪后接管并复用缓存。路由 `head` 需要的少量字段可单独传递，避免重复传输整份资料。

虚拟列表首次渲染使用同一范围，测量后再按实际容器滚动。表格首屏和窗口缩放共用[列宽算法](src/features/wiki-pages/list-page/table-geometry.ts)。`fitTableColumns` 会嵌入首屏脚本，保持函数独立，不引用外部变量。慢网下检查接管前输入的搜索词是否生效，阻断资料请求后检查重试能否恢复。

参照[图鉴详情](src/routes/omnidex_.$id.tsx)在 `staticData` 声明菜单选中项和返回链接，加载器提供标题。[关联链接](src/features/entry-relations/links.tsx)保留最初的列表或工具来源。检查[来源路径](src/features/entry-relations/list-origin.ts)并为直达详情提供默认返回入口。目录只做页内定位，配方、获取和用途按关系含义去重。

关联生活指南时，先按[游戏资料调查](../../.agents/skills/investigate-game-data/SKILL.md#核对生活指南)核对原文。将分页编号、分类、分组和篇内页码登记在[指南分页](src/features/handbook/guide-pages.ts)，由业务页面按对象和条件选取。标题、正文和媒体统一使用当前语言的指南视图。客户端更新后运行[手册发布检查](scripts/release-checks/checks/handbook.ts)，同名分页和名称相近的不同玩法还需按正文复核。

### 搜索与阅读状态

名称搜索共用[搜索框](src/features/name-search/search-input.tsx)和 `q`。列表别名随页面资料提供。中文拼音直达由路由和水合流程按[匹配规则](src/features/name-search/matcher.ts)准备，普通浏览无需等待。全站搜索在打开时准备。

全站搜索按玩法、工具和指南标题定位手册内容。指南标题取自[当前语言的指南视图](src/features/global-search/guide-targets.ts)，同篇同名分页共用入口，跨篇重名用正文摘要区分。搜索指南正文时用手册目录。

- **分享与刷新**　查询条件、章节目标、内容页签 `view`、布局 `layout`、排序和地图定位写入 URL，省略空值和默认值。[列表](src/features/wiki-pages/list-page/layout.ts)默认卡片，[星海](src/features/starsea/search.ts)默认地图。
- **校验**　以当前路由和页签的完整选项为准，参数改名或格式变更无需兼容。丢弃未知字段和无效值，多选仅移除无效项，保留合法但无结果的组合。
- **工具输入**　配肥保留种植等级和原料用量，染发保留查法和有序花材。连续调整时[替换当前记录并保持滚动位置](src/features/wiki-pages/tool-navigation.ts)。内部搜索、排序、编辑位置和浮层开关留在页面内。
- **返回**　前进和后退由路由恢复滚动位置。详情搜索词、展开项和图谱视野通过[阅读状态](src/features/wiki-pages/detail-page/reading-state.ts)按浏览记录在内存中恢复，刷新后不保证保留。

## 多语言

- 游戏界面已有的固定文案按[客户端固定文案](../../tools/extraction/README.md#客户端固定文案)生成，禁止手改 [messages/client](messages/client/)。原文影响机制理解或混淆选项时，按[客户端修正](../../tools/extraction/docs/extraction-requirements.md#客户端修正)在来源模块记录依据和复核条件。
- 网站自有文案在 [messages](messages/) 下按[界面语言](src/features/localization/locales.ts)维护同名消息。数据保留可计算的数值，单位和格式由本地化层处理。把变量作为具名参数传入完整句子，让各语言决定语序与空格。
- 网站自有文案和[玩法标签补译](../../tools/extraction/README.md#玩法标签名称)须覆盖全部支持语言。由 AI 结合界面、关联数据和游戏术语，逐条从原文直接译入目标语言并审校。禁用机翻服务、脱离语境的批量直译、经第三种语言转译或仅做简繁转换。无需母语人士复核。
- 逐项核对条件、否定、数值、单位和占位符，检查不同数量下的语法、相邻选项的区分度与窄屏可读性。相同原文在不同场景可采用不同译法。自动检查通过后仍需语义审校。
- 修改文案后运行 `vp run website#check-i18n` 检查来源、缺译和参数。该检查已纳入[提交前检查](../../CONTRIBUTING.md#提交前检查)和部署验证。
- 清理文案时用 `vp run website#audit-unused-messages` 查找未使用的消息。分析不完整时工具会保留诊断并跳过未使用判定，需核对源码引用后再删除。
- 站名取意于「种星人的手帐」，中文简作「种星手帐」。新增语言时，先从客户端核对当地玩家称谓（可查 1.0.0 版 TextMap 的 `294746520`「种星人默认头像」），再按当地习惯表达「手帐」。完整站名属于网站自有文案，`site_name` 与 `site_title` 中的品牌名保持一致。
- 组件或函数在使用时读取消息，资料投影在目标语言上下文中运行。切换语言时检查页面文案、列表筛选和详情链接，避免复用上一种语言的结果。
- [路由器](src/router.tsx)处理语言前缀，[服务端](src/server.ts)通过 Paraglide 为无前缀导航协商语言。分享指定语言的页面时保留前缀。安装名称与启动地址由[对应语言的应用清单](src/features/install-app/manifest.ts)提供。

## 数据与资源

图鉴列表从[共用索引](src/features/omnidex/data/indexes.ts)投影页面数据。[「全部物品」页](src/features/omnidex/data/omnidex.ts)收录所有正式物品，不含集合和仅供引用物品。

新增资料入口时，在[派生文档清单](../../packages/schema/src/website-resources/views.ts)登记逻辑路径，在[打包投影](scripts/resource-views/derive.ts)生成正文。页面通过[网站资料读取器](src/features/resources/views.ts)按逻辑路径加载。读取器负责界面语言到资源语言的映射、分片定位与缓存，详情调用方只需提供条目 ID。

图片和视频通过 [resourceUrl](src/features/resources/reader.ts) 解析资源包内的路径。生活指南先显示封面，点击播放后才请求 MP4。加载失败时，先按[贡献指南](../../CONTRIBUTING.md#环境配置)确认资源来源。视频无法播放或拖动时，检查浏览器网络面板中的 [Range 请求与响应](../../tools/resources/README.md#校验与发布)。

资料结构变更见[共享数据契约](../../packages/schema/README.md#资料集图片与发布)。

### 发布契约检查

在仓库根目录运行 `vp run website#verify-contracts`，逐语言验证本地资源是否满足网站对可见性、分组和命名的假设。失败时按报告中的语言和数据位置核对来源。复核已发布版本时按[网站资源管理](../../tools/resources/README.md#校验与发布)操作。

新增检查时在[检查目录](scripts/release-checks/checks/)实现并[注册](scripts/release-checks/index.ts)。关键预期应独立于生产配置，避免配置错误被同一套判断放过。测试覆盖有效和失败样例。
