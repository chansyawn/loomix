# 网站视觉设计

> **维护范围** 跨页面的视觉取舍、组件选择和人工验收。开发时对照同类页面与[本地设计系统](README.md#本地开发)，尺寸、配色和交互状态以共享组件为准。

## 设计原则

- 采用轻手帐风格。首页和插画可用缝线、手绘轮廓与轻微倾斜。图鉴突出游戏原图，表格、筛选和工具面板减少装饰，文字与控件保持水平。
- 按阅读顺序分组，用间距和对齐区分层次。出现大片空白时先检查列数、分组和固定高度。空间不足时先省去重复说明，保留名称、消歧信息、数值、单位和操作状态。禁止用内部编号补名、消歧或占位。
- 宽高分别适配到 **320 CSS 像素**，更小视口仍能访问基本内容。按空间重排、收纳次要操作或局部滚动。同组控件保持同档尺寸，避免逐项缩放或强制页面最小宽高。

## 响应式布局

- 优先用自然换行、弹性布局和 `clamp()` 分配空间。需要切换布局时使用 Tailwind 标准断点，样式表用 `@variant`，脚本和 `meta` 复用[视口查询](src/ui/hooks/use-media-query.ts)。
- 导航和说明弹窗按视口切换。`md` 起使用常驻侧栏和 Dialog，`2xl` 起自动展开导航，优先利用页面达到最大宽度后的留白。用户手动收放时按实际空间重排。
- 页面内部按容器宽度切换，联动元素由共同容器控制。普通双栏用 `@3xl`，带目录的阅读双栏用 `@4xl`。扣除目录、间距和内边距后，正文应能容纳 `@xl` 比较表。完整筛选栏按工具栏自身的 `@5xl` 切换。
- 卡片网格、虚拟列表、局部控件和矮屏等有明确尺寸约束时，可在所属模块集中维护计算依据。验收时检查断点两侧，逐渐加宽窗口时避免主要布局退回单栏、列表或收起的工具栏。

## 样式组织与主题

- 优先组合[基础组件](src/ui/components/)，缺少合适组件时通过 shadcn CLI 按需引入。页面专属布局和交互放在业务层。共性问题在共享主题或组件中解决，核对所有调用方并说明影响。
- 单个元素的布局和简单状态用 Tailwind。多个元素随同一断点联动时，在功能目录用 CSS Module，正文与占位共用。优先使用原生 CSS 和主题变量，运行时坐标、尺寸与颜色由组件传入。
- [全局入口](src/app/styles.css)组装[共享样式](src/ui/styles/)。按[主题](src/ui/styles/theme.css)和[手帐样式](src/ui/styles/journal.css)区分纸面、卡片、次级底色与浮层。专属配色留在对应模块，稀有度和色样保留游戏含义。修改纸面时同步核对[首屏主题色](src/app/root-document.tsx)和[安装背景](src/features/install-app/manifest.ts)。
- 按[阅读用途](src/ui/styles/typography.css)选字级并保留行高。比较数值用等宽数字，逐位核对的字母数字代码用等宽字体。[输入框](http://localhost:3250/zh-hans/dev/design?section=components#inputs)分别使用 `variant="tabular"` 和 `variant="code"`。价格按数字基线对齐，货币图标垂直居中。居中标题的图标与首行一起居中，续行独立居中。左对齐图文列表为图标预留独立列。[排版示例](http://localhost:3250/zh-hans/dev/design#typography)
- 纯文字链接用 `inline-link`。带方向箭头的跳转用 `arrow-link`，图文链接含缺图占位时也保持无下划线。
- 通过 [ResourceImage](src/features/resources/resource-image.tsx) 区分列表主图、详情大图与贴纸。横图保留原比例，缺图仍对齐名称。表格小图保留原图，照片与贴纸按用途选择轮廓和投影。

## 组件选择

- 切换独立内容或任务用 [Tabs](src/ui/components/tabs.tsx)，调整同一内容的呈现方式或局部选项用 [ToggleGroup](src/ui/components/toggle-group.tsx)。缩小结果范围用筛选。
- 平铺单选用 RadioGroup，选项多时用 Select。多选用 CheckboxField。将名称和数量纳入整行点击区。[选择示例](http://localhost:3250/zh-hans/dev/design?section=components#choices)
- 执行操作用 Button，属性、计数和已选条件用 Badge。可操作的标签整枚可点，移除条件显示 ×。Button 和 Toggle 的图标默认随控件尺寸缩放，图标边长为控件标准高度的一半。纯图标按钮须有可访问名称。焦点、选中和错误应能同时辨认。[操作示例](http://localhost:3250/zh-hans/dev/design?section=components#actions)
- 独立信息组用 Card，组内条目用 Item。优先靠图像识别时用[卡片](http://localhost:3250/zh-hans/dev/design?section=patterns#cards)。窄屏仍需逐列比较时用 [ResultsTable](src/features/wiki-pages/list-page/results-table.tsx)，可按行标题分组阅读的短表用 [ComparisonTable](src/features/wiki-pages/comparison-table.tsx)。
- 列表中的长名称和多项内容分别用 OverflowText、OverflowList。详情正文与浮层内自然换行。优先保留原生滚动条，溢出难以发现或需要整列翻动时用[方向按钮](src/ui/components/scroll-button.tsx)。[溢出示例](http://localhost:3250/zh-hans/dev/design?section=components#overflow)
- 简短提示用 Tooltip，需要点击阅读、访问链接或操作时用 Popover。Dialog 和 Sheet 统一标题与关闭位置，固定首尾时只滚动正文。[浮层示例](http://localhost:3250/zh-hans/dev/design?section=components#overlays)

### 内容归属

- **详情**　展示当前对象的完整信息。苹果树列出果实和每项砍树掉落，碎木按来源列出数量和概率。长列表在原处展开，优先保留其他获取途径的可见性。
- **谷地手册**　玩法速查按玩家的查询目的重新组织相同资料，如对照树种、按赛果查奖励、按亲密度查友邻能力。目录负责查找，正文默认展示完整对照。从目录搜索或物品详情按掉落物查看时，用可移除的标签标明范围。游戏指南沿用客户端生活指南的目录和分页，与就地说明共享正文和媒体。[业务示例](http://localhost:3250/zh-hans/dev/design?section=patterns#handbook)
- **探索谷地与谷地工具**　商店等可直接浏览的资料放在探索谷地。需要玩家提供条件、计算或组合方案的功能放在工具，如配肥与染发。好星友市集提供外部交易服务，也从工具进入。

### 资料与说明

- 按[提取要求与规范](../../tools/extraction/docs/extraction-requirements.md#收录准入)展示资料。缺少依据时连同单位、标题和空入口一起省去。部分覆盖写明范围，约号只表示数值近似。
- 必要条件直接写在数据旁。术语、数值和表头释义用 [HintTooltip](src/ui/components/tooltip.tsx)，支持悬停、聚焦和轻触。点击展开的文字提示用 [PopoverTrigger](src/ui/components/popover.tsx) 的 `variant="hint"`。两者共用 `inline-hint`，虚线不占布局空间。图文混排时用 `data-hint-label` 标记需要虚线的文字。表头收起时将入口移到可见文字上。截断名称仅保留省略号。
- 概览中各非空分组统一显示标题。数量、次数、概率和触发条件写在正文。需要独立查阅或比较时用文字链接，指向对应条目或章节。
- 谷地手册与多主题说明共用[目录样式](src/features/handbook/directory-items.tsx)。双栏时左侧目录用卡片底色，右侧正文直接排在纸面上。速查用纯文字分组，始终展开。游戏指南在分组标题旁显示图标，一次展开一组。子项与分组左对齐，搜索结果和问题列表直接平铺。宽屏手册正文随页面滚动，长目录独立滚动。窄屏从目录进入正文，返回时定位到原选项。
- 图文、视频和多步规则用 [GuideDialog](src/features/handbook/guide-dialog.tsx)。ⓘ 靠近解释对象，能力说明跟随能力名称，整页共用时放顶栏。单个主题直接展示正文，连续步骤顺序阅读。多个主题用问题目录，宽屏 Dialog 左侧选题、右侧阅读，窄屏在同一个底部 Sheet 内进出正文。切换时保持浮层尺寸、关闭位置和各主题的阅读进度，返回目录时定位到原选项。
- 网站专属说明放在首个主题，按[正文小节](src/features/handbook/guide-content.tsx)提供标题、内容和可选示例。业务组件负责示例内部的排列和交互，弹窗统一正文排版与示例底色、间距。游戏指南主题提供直达原文的链接。[说明弹窗示例](http://localhost:3250/zh-hans/dev/design?section=patterns#guide-dialog)
- 需说明依据时，在字段或组标题旁用青绿色的 [ReferenceBadge](src/features/wiki-pages/reference-badge.tsx) 标记「ⓘ 参考」。同一前提只标一次，入口避开整行链接和折叠按钮。用玩家能理解的条件和操作说明推断前提、实测范围或外部来源。

## 跨页面交互约定

- **操作与反馈**　相同目的地的图文共用一个可聚焦的[链接](src/features/entry-relations/links.tsx)，整行入口整体反馈。角标、树形展开和标题旁的独立操作各自可聚焦。按可见文字对齐控件，保持点击区和焦点环稳定。触屏保留按下反馈，尊重减少动态效果偏好。
- **导航与返回**　[PageFrame](src/features/wiki-pages/page-frame.tsx) 保持唯一主标题。页面操作放在[顶栏](src/features/site-shell/header-action.tsx)，筛选和排序留在内容区。切换页签新增历史记录，保留目标页签能等价表达的奇季筛选。切换列表布局替换当前记录。返回时恢复筛选、布局、展开状态和阅读位置。状态管理见[网站应用](README.md#url-与阅读状态)。
- **列表与比较**　复用[列表工具栏](src/features/wiki-pages/list-page/toolbar.tsx)。多组条件用[筛选抽屉](src/features/wiki-pages/list-page/filter-sheet.tsx)。空间不足时先收起文字，再合并选项，每项操作保留一个入口。调整条件时保持选项位置稳定，加载、空结果和正常状态的列表起点对齐。[列表示例](http://localhost:3250/zh-hans/dev/design?section=patterns#list)
- **卡片与表格**　卡片优先保留当前比较项和单位。同排图像、标题与占位对齐。表格将常用比较项靠近名称，合并字段保留独立排序。主行用底色标识展开状态，展开区只给当前悬停的图文链接加底色。横滚时固定列不透底，键盘焦点完整可见。窄屏短表按行标题分组并收起空字段。[表格示例](http://localhost:3250/zh-hans/dev/design?section=patterns#tables)
- **表格对齐**　名称、等级与带说明的标题按首行文字基线对齐（`baseline`），图文项以名称提供基线。以图片、数值或操作为主的行垂直居中（`middle`）。各列为独立的多行内容时顶部对齐（`top`）。窄屏重排后只对齐同排字段。
- **详情与关联**　简短字段放入[概览](src/features/wiki-pages/detail-page/overview.tsx)，需比较或展开时独立成章。成员用[贴纸网格](src/features/wiki-pages/detail-page/relation-grid.tsx)，用途和候选用[图文行](src/features/entry-relations/gameplay-relation-item.tsx)。仅用箭头连接已确认的先后关系。跨页直达具体条目时短暂高亮目标行，保留已展开内容。
- **工具与地图**　从详情打开工具时带入当前选择。[双栏工具](src/features/wiki-pages/tool-workspace.tsx)改选时保留列表位置，窄屏连续操作时只更新摘要。地图与图谱共用常驻的[缩放控件](src/ui/components/zoom-controls.tsx)和[视口逻辑](src/features/wiki-pages/use-zoom-viewport.ts)。独立视图用滚轮缩放，详情内用 Alt（Mac 上为 Option）配合滚轮，普通滚轮用于阅读正文。拖动结束时避免误触链接，区分选中、搜索命中和当前位置。

## 设计验收

按改动选取路径，在相同主题和宽度下对照共享示例与实际页面。覆盖桌面、窄屏和矮屏，切换明暗主题，使用 `/de/` 检查长词、`/th/` 检查上下附标。交付时说明实测页面、语言、状态和未验范围。

| 检查对象   | 推荐路径与观察点                                                                                                                                                |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 主题与组件 | [设计系统](README.md#本地开发)对照常用纸面，普通文字对比度至少 4.5∶1，焦点环与相邻底色至少 3∶1。比较内页、卡片、浮层中的尺寸、选中、禁用、错误和焦点。          |
| 导航与首屏 | 首页 → 图鉴 → 工具。检查侧栏收放、抽屉关闭、矮屏末项和焦点返回。按[网站应用](README.md#seo-与首屏渲染)延迟脚本加载，核对首行、滚动条、地图点位和连线。          |
| 浏览与比较 | 植物和商店增删筛选、切换布局、刷新。检查首尾行、固定列、翻列、长名称和多项溢出。工作台对照正常、加载、空结果和失败重试。                                        |
| 详情与返回 | 从列表进详情，再进关联项并返回。对照种子、套组、小栖地的图文与友邻短表。直达章节、展开候选、搜索再清空，核对阅读位置、缺图和空字段。                            |
| 手册与说明 | 苹果树 → 对比树种 → 碎木 → 对比树种，核对正反向数量和概率。搜索创想卡并切换页签，检查标签和滚动。对照友邻能力、染发与游戏指南，检查说明的归属、设备切换和媒体。 |
| 工具联动   | 鲜花详情打开杂交和染发，检查选择、图谱拖动与返回。配肥连续添加原料，染发切换查法，抽屉打开时加宽窗口。星海跨区定位、缩放、切换视图并返回，核对结果范围和位置。  |
