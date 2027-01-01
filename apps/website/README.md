# 网站应用

> **维护范围** 网站开发、跨模块接入、翻译审校与资源排障。只记录必要操作、共享约定和影响实现选择的约束。具体业务行为由所属模块和测试维护，视觉与交互见[网站视觉设计](DESIGN.md)。

## 本地开发

按[贡献指南](../../CONTRIBUTING.md#本地开发)启动网站。命令默认在仓库根目录执行。用 `vp run website#test` 运行非 UI 测试，用 `vp run website#build` 构建网站。

- **本地预览**　按[客户端资源提取](../../tools/extraction/README.md#提取打包与本地安装)安装本地资源，运行 `vp run website#build -- --mode local-resources`，再到 `apps/website` 运行 `vp preview --mode local-resources`。远程资源的跨域加载在 PR 预览中验收。
- **界面验收**　开发时打开[设计系统](http://localhost:3250/zh-hans/dev/design)，按[网站视觉设计](DESIGN.md#设计验收)对照实际页面。新增共享用法时优先更新[已有示例](src/features/dev/design/)。

## 开发约定

- **目录职责**　[app](src/app/) 组装根文档、全局样式和 Provider，[routes](src/routes/) 接入路由和 HTTP 入口。[ui](src/ui/) 放通用组件和样式，[wiki-pages](src/features/wiki-pages/) 共享页面布局和交互，专属逻辑与样式放在[各功能目录](src/features/)。
- **静态文件**　`/assets/` 仅存放带内容哈希的构建产物。固定网址的文件放在 `public/` 的其他路径。修改 [Logo 母版](public/logo.svg)后运行 `vp run website#generate-icons`，一并提交分享和安装图标。

### React 开发

- 手写 `import()` 按需加载组件时，优先用 TanStack Router 的 `lazyRouteComponent`，复用路由分包加载失败后的单次刷新机制。参照[全站搜索](src/features/global-search/trigger.tsx)。路由自动分包沿用框架默认行为。
- 默认依赖 React Compiler 自动记忆化，仅在有明确需求或性能测量依据时手动优化。修改[编译器配置](vite.config.ts)时查阅[插件文档](https://github.com/vitejs/vite-plugin-react/tree/main/packages/plugin-react#react-compiler)，运行 `vp check` 与 `vp run website#build`，并确认产物含自动记忆化代码。

## 页面接入

### 路由与导航

独立功能使用一级路由和同名的 `features/<功能>/` 目录。菜单分组与路由层级解耦，语言前缀交给本地化层。URL、筛选、关联和图标使用稳定标识。

在[主导航](src/features/site-shell/navigation.ts)、[万象收藏](src/features/omnidex/list-navigation.ts)或[谷地工具](src/features/site-shell/tools-navigation.ts)登记入口。分组内的站内页面放入 `items`，依赖区服的外链由 `externalItems` 提供。按[首页应用图标](../../.agents/skills/home-app-icons/SKILL.md)准备素材并[配置图标](src/features/site-shell/app-artwork.ts)。

### SEO 与首屏渲染

- 静态入口在[页面清单](src/features/site-seo/pages.ts)登记路径和渲染方式，在[页面元信息](src/features/site-seo/head.ts)维护多语言标题和描述，路由使用 `staticPageHead`。默认用 `ssr`，仅依赖语言和绑定资料版本的首屏可用 `prerender`。
- 动态详情由服务端加载可序列化的数据，核对初始正文和 `canonical`。[站点地图](src/features/site-seo/sitemap.ts)只收录可访问的独立页面。向 Search Console 提交根索引 `/sitemap.xml` 即可。
- 服务端与浏览器首次渲染保持结构和虚拟列表范围一致。展示偏好优先用 CSS，依赖本地存储或平台的信息由[根文档](src/app/root-document.tsx)在首次绘制前初始化。
- 在生产预览中分别打开默认地址和带筛选的地址，延迟脚本加载，对照水合前后的布局、图标和查询结果。慢网下检查水合前输入的搜索词是否生效，阻断资料请求后检查重试能否恢复。
- 使用已发布资源构建后，运行 `vp run website#verify-build` 核对站点地图和预渲染产物。

### 列表与详情

- 列表和工具复用[页面框架](src/features/wiki-pages/page-frame.tsx)和[页签](src/features/wiki-pages/page-tabs.tsx)。默认随页滚动，表格用 `wide`，独立滚动的工具面板用 `fill`。
- [共享列表](src/features/wiki-pages/list-page/)的卡片和表格共用查询结果。图鉴复用 [OmnidexResults](src/features/omnidex/list.tsx) 和[对应占位](src/features/omnidex/list-loading.tsx)，两者共用列定义、默认值和筛选计数。
- `pendingComponent` 须在页面分包加载前可用。复用[列表占位](src/features/wiki-pages/list-page/loading.tsx)、[详情布局](src/features/wiki-pages/detail-page/layout.tsx)或工具框架，避免引入完整页面。空数据、加载失败和页面不存在用[公共页面状态](src/features/wiki-pages/page-states.tsx)。
- 参照[图鉴详情](src/routes/omnidex_.$id.tsx)在 `staticData` 声明菜单选中项和返回链接，由加载器提供标题。核对[来源路径](src/features/entry-relations/list-origin.ts)，让[关联链接](src/features/entry-relations/links.tsx)保留最初来源，为直达详情提供默认返回入口。
- 按[内容归属](DESIGN.md#内容归属)选择展示位置。关联游戏指南时，按[游戏资料调查](../../.agents/skills/investigate-game-data/SKILL.md#核对客户端资料)核对原文，在[指南分页](src/features/handbook/guide-pages.ts)登记单页或整篇目标。客户端更新后执行[发布契约检查](#发布契约检查)，同名分页和名称相近的玩法还需按正文复核。

### URL 与阅读状态

- 名称搜索共用[搜索框](src/features/name-search/search-input.tsx)和 `q`。将分享或刷新时要保留的筛选、页签 `view`、布局 `layout`、排序、定位和工具输入写入 URL，省略空值与默认值。
- 按当前路由和页签的完整选项校验，丢弃未知字段和无效值。多选只移除无效项，保留合法但无结果的组合。参数改名或格式变更无需兼容。
- [谷地手册](src/features/handbook/search.ts)统一管理页签、章节和搜索。章节就近维护专属参数校验、链接生成和锚点命名，跨页引用用对应的链接函数。各页签记住搜索和阅读位置。切换章节清除前一章的专属参数。查询参数保存选择，锚点用于一次定位和短暂高亮，前进后退优先恢复阅读位置。
- 连续调整工具输入时[替换当前记录并保持滚动位置](src/features/wiki-pages/tool-navigation.ts)。临时编辑状态留在页面内。详情页用[阅读状态](src/features/wiki-pages/detail-page/reading-state.ts)保存仅需在前进或后退时恢复的内容。

## 多语言

- **文案来源**　按[客户端资源提取](../../tools/extraction/README.md#客户端固定文案)生成游戏固定文案，禁止手改 [messages/client](messages/client/)。原文影响机制理解或混淆选项时，按[提取要求与规范](../../tools/extraction/docs/extraction-requirements.md#客户端修正)在来源模块记录修正依据和复核条件。
- **网站文案**　在 [messages](messages/) 按[界面语言](src/features/localization/locales.ts)维护同名消息。保留可计算的数值，由本地化层处理单位和格式。把变量作为具名参数传入完整句子。
- **翻译**　网站自有文案和[玩法标签补译](../../tools/extraction/README.md#玩法标签名称)须覆盖全部支持语言。由 AI 结合界面、关联数据和游戏术语，逐条从原文直接译入目标语言并审校。同一原文可按语境选用不同译法。禁用机翻服务、脱离语境的批量直译、经第三种语言转译或仅做简繁转换。无需母语人士复核。
- **审校**　运行 `vp run website#check-i18n` 后仍需逐项核对条件、否定、数值、单位和占位符，检查不同数量下的语法、相邻选项的区分度与窄屏可读性。清理文案时用 `vp run website#audit-unused-messages` 排查未使用的消息。分析不完整时先处理诊断，删除前核对源码引用。
- **站名**　取意于「种星人的手帐」，中文简作「种星手帐」。新增语言时先从客户端核对当地玩家称谓（可查 1.0.0 版 TextMap 的 `294746520`「种星人默认头像」），再按当地习惯表达「手帐」。`site_name` 与 `site_title` 中的品牌名保持一致。
- **语言切换**　使用时读取消息，在目标语言上下文中投影资料。切换后核对文案、筛选和详情链接。分享指定语言的页面时保留语言前缀。

## 数据与资源

- **资料读取**　列表和工具用 [loadPageView 和 usePageView](src/features/resources/page-view.ts) 读取资料，水合时只传路径，`head` 所需的少量字段可单独传递。详情通过[网站资料读取器](src/features/resources/views.ts)按逻辑路径加载。图片和视频用 [resourceUrl](src/features/resources/reader.ts) 解析路径。
- **新增投影**　在[派生文档清单](../../packages/schema/src/website-resources/views.ts)登记逻辑路径，在[打包投影](scripts/resource-views/derive.ts)生成正文。结构变更按[共享数据契约](../../packages/schema/README.md#资料集图片与发布)处理。
- **合读与引用**　合并阅读或省略重复段落时保留适用对象、条件和例外。依赖某段原文来改写、摘录或隐藏内容时，对照原文及其身份建立复核检查，原文变化后重新判断。普通跳转只核对目标和锚点。
- **参考说明**　在网站的[参考说明](src/features/wiki-pages/reference-notes.ts)统一维护文案入口和引用，按玩法判断适用范围，同一前提只展示一次。采集须先看[整组奖励](src/features/handbook/activities/gathering/data.ts)再按产物反查，否则会漏掉同组材料的概率前提。
- **同名标签**　不同筛选入口保留各自的 ID。同组内重名时用[上级名称或父子范围](src/features/omnidex/filters/tag-labels.ts)区分。分类树按 ID 确定父级，完整路径仍同名时用[物品类型或各分支独有的示例](src/features/omnidex/filters/tag-options.ts)区分。示例取自当前页面未筛选的物品，缺少可靠示例时保留原名。验收时分别从详情进入列表，核对筛选摘要、命中范围和切换语言后的选择。
- **获取提示**　按来源 ID 判断当前条目的明细能替代哪些提示，保留其他来源。标题、列表和详情在输出时才按[可见文字去重](src/features/omnidex/acquisition-hints.ts)。名称搜索沿用条目名称与别名。
- **公开数据**　[网站适配](scripts/dataset-documents.ts)提供语言名称、下载地址和发布信息，挂载[公开资料生成器](../../tools/resources/src/dataset-documents.ts)输出的 `/README.md`、`/datasets.json` 和 `/datasets/schema.json`。字段说明与指南的分工见[共享数据契约](../../packages/schema/README.md#资料集图片与发布)。调整授权时同步核对[网站声明](src/features/site-info/site-notice.tsx)，修改爬虫策略后检查线上 `/robots.txt` 是否被边缘配置覆盖。
- **资源排障**　加载失败时先按[贡献指南](../../CONTRIBUTING.md#环境配置)确认资源来源。[站点索引](scripts/site-index.ts)构建失败时核对发布域名、清单和对应语言文件。视频无法播放或拖动时按[网站资源管理](../../tools/resources/README.md#核对验收结果)核对 Range 响应。

### 发布契约检查

运行 `vp run website#verify-contracts`，逐语言验证本地资源是否满足网站对可见性、分组和命名的假设。失败时按报告中的语言和数据位置核对来源。复核已发布版本见[网站资源管理](../../tools/resources/README.md#校验与发布)。

新增检查时在[检查目录](scripts/release-checks/checks/)实现并[注册](scripts/release-checks/index.ts)。关键预期应独立于生产配置，测试覆盖有效和失败样例。
