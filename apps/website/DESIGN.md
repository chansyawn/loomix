# 网站视觉设计

> **维护范围** 跨页面的视觉取舍、组件选择和人工验收。用[本地设计系统](README.md#本地开发)对照组件变体和交互状态，尺寸、配色和参数以共享实现为准。

## 设计原则

- 采用轻手帐风格，让玩家先认出物品、读懂数值、找到操作。首页和插画可用缝线、手绘轮廓与轻微倾斜。图鉴突出原图，表格、筛选和工具面板减少装饰，文字与控件保持水平。
- 先对照同类页面，按阅读顺序分组，用间距和对齐区分层次。出现大片空白时先检查列数、分组和固定高度。空间不足时先省去重复说明，保留可识别的名称、消歧所需的上下文、数值、单位和操作状态。禁止用内部编号补名、消歧或占位。
- 宽高分别适配到 **320 CSS 像素**，保持更小视口的基本内容可达。优先复用断点，按空间重排、收纳次要操作或局部滚动。同组控件保持同档尺寸，避免逐项缩放或强制页面最小宽高。

## 样式组织

- 优先复用[基础组件](src/ui/components/)及其组合，缺少合适组件时通过 shadcn CLI 按需引入。页面专属布局和交互放在业务层。多处出现的共性问题优先修改共享主题或组件，评估所有调用方并说明影响。
- 元素自身的布局和简单状态用 Tailwind。多个元素随同一断点重排或联动时，使用功能目录的 CSS Module，正文与占位共用。优先写原生 CSS、引用主题变量，由组件传入运行时坐标、尺寸和颜色。
- [全局入口](src/app/styles.css)组装主题、基础规则和全站组件样式。跨场景的视觉效果放在[共享样式](src/ui/styles/)，共同的结构和交互由组件封装。

## 主题

对照[配色与控件状态](http://localhost:3250/zh-hans/dev/design#states)选择[主题](src/ui/styles/theme.css)与[手帐样式](src/ui/styles/journal.css)。侧栏、星图的专属配色留在对应模块，稀有度、花色和色样保留游戏含义。

- **层次**　章节直接铺在纸面上，独立信息组用卡片，表头、输入区和浅底标签用次级底色。浮层用投影分层。修改纸面时同步核对[首屏主题色](src/app/root-document.tsx)和[安装背景](src/features/install-app/manifest.ts)。
- **文字**　按[阅读用途](src/ui/styles/typography.css)选字级，保留行高。居中标题的前置图标与首行文字一起居中，续行独立居中。左对齐图文列表为图标预留独立列。比较数值用等宽数字，荧光笔标记随文字逐行换行。[排版示例](http://localhost:3250/zh-hans/dev/design#typography)
- **图片**　通过 [ResourceImage](src/features/resources/resource-image.tsx)区分列表主图、详情大图与小贴纸。表格小图保留原图，独立照片与贴纸按用途选择轮廓和投影。
- **交互**　按可见文字对齐组内控件，点击区向两侧延伸。整行入口整体反馈，独立角标可单独聚焦。贴纸和名称同步反馈，保持文字、点击区与焦点环稳定。触屏保留按下反馈，尊重减少动态效果偏好。框架收放时按最终宽度排版。[控件样式](src/ui/styles/control.css) · [贴纸反馈](src/ui/styles/artwork.css)

## 基础组件

### 选择与操作

- 切换独立内容或任务用 [Tabs](src/ui/components/tabs.tsx)，切换同一内容的呈现方式或局部选项用 [ToggleGroup](src/ui/components/toggle-group.tsx)。缩小结果范围用筛选，高频单选可平铺，选项多时用 Select。
- [Button](src/ui/components/button.tsx) 用于执行操作，[Badge](src/ui/components/badge.tsx) 表示属性、计数或已选条件。可操作的标签整枚可点，移除条件显示 ×。纯图标按钮须有可访问名称。焦点、选中和错误应能同时辨认。[操作示例](http://localhost:3250/zh-hans/dev/design?section=components#actions)
- 平铺选项用 RadioGroup 或 CheckboxField，将名称和数量纳入整行点击区。树形展开按钮独立，同级预留相同位置。[Accordion](src/ui/components/accordion.tsx) 的独立操作放在标题按钮旁。[选择示例](http://localhost:3250/zh-hans/dev/design?section=components#choices)
- [Card](src/ui/components/card.tsx) 容纳独立信息组，组内条目用 Item。需要对照多项字段时用 [Table](src/ui/components/table.tsx)，窄屏转为字段组后只保留组内控件的交互反馈。

### 溢出与浮层

- [OverflowText](src/ui/components/overflow-text.tsx) 只在实际截断时提示全文，链接和按钮复用原入口。详情正文和浮层中的名称自然换行。[OverflowList](src/ui/components/overflow-list.tsx) 优先保留首项，单项优先显示全名。`+N` 表示收起的数量，展开后按原序列出全部内容和总数。[溢出示例](http://localhost:3250/zh-hans/dev/design?section=components#overflow)
- 默认保留原生滚动条。难以发现溢出或需要按列翻动时，在有隐藏内容的一侧显示[方向按钮](src/ui/components/scroll-button.tsx)。优先露出焦点项，其次是选中项，按钮显隐保持内容位置稳定。
- 简短补充说明用 Tooltip，需要点击阅读、访问链接或操作时用 Popover。Dialog 和 Sheet 共用标题和关闭位置，抽屉固定首尾时只滚动正文。菜单和搜索结果区分当前指向与已选项。[浮层示例](http://localhost:3250/zh-hans/dev/design?section=components#overlays)

## 业务组件

### 资料与说明

- 根据[收录准入](../../tools/extraction/docs/extraction-requirements.md#收录准入)展示资料。已确认的内容直接展示，约号只表示数值近似。缺少依据时一并省去值、单位、标题和空入口。部分覆盖写明具体范围，例如仅覆盖已知报价的用料。
- 需要附参考说明时，在字段或组标题旁用 [ReferenceBadge](src/features/wiki-pages/reference-badge.tsx) 显示「参考 ⓘ」。同一前提只标一次，入口避开整行链接和折叠按钮。点击或轻触后，用玩家能理解的条件和操作说明推断前提、实测范围或外部来源。调查过程留在业务文档。
- 解释术语、数值、章节或表头时用 [HintTooltip](src/ui/components/tooltip.tsx)，在对应文字下画浅虚线，支持悬停、聚焦和轻触。表头收起时把入口移到组内可见文字上。截断名称仅保留省略号。
- 指向生活指南用 [GuideLinks](src/features/handbook/guide-links.tsx)。列表和工具放在顶栏，详情放在对应章节标题旁。单条直达分页，多条展开「相关指南」目录，有演示时附封面与时长。简短的条件说明仍放在字段旁。

### 页面与跳转

- [站点框架](src/features/site-shell/site-layout.tsx)的侧栏固定品牌、帮助与反馈和底部工具，只滚动菜单。手机用导航抽屉。首页和搜索共用 [AppIcon](src/features/site-shell/app-icon.tsx)。
- [顶栏](src/features/site-shell/site-header.tsx)左侧是路径，最右是全站搜索。页面操作使用 [HeaderAction](src/features/site-shell/header-action.tsx)，筛选和排序留在内容区。空间不足时先收起快捷键和按钮文字。[PageFrame](src/features/wiki-pages/page-frame.tsx) 保持唯一主标题，详情以当前条目为主。
- 切换内容页签时新增历史记录，保留目标页签能等价表达的奇季筛选。切换列表布局时替换当前记录。返回时恢复筛选、布局、展开状态和阅读位置。状态管理见[网站应用](README.md#url-与阅读状态)。
- [详情链接](src/features/entry-relations/links.tsx)保留来源。相同目的地的图文合为一个可聚焦的链接，其他操作独立。章节入口放在标题旁，字段入口紧跟内容。已列全且可逐项查看的集合省去重复列表入口。打开工具时带入当前选择。
- [详情锚点](src/features/wiki-pages/detail-page/use-reading-section.ts)默认只定位。跨页直达具体字段或条目时短暂高亮目标行，保留已展开的候选列表。
- 关联条目用 [GameplayRelationItem](src/features/entry-relations/gameplay-relation-item.tsx)，传入物品身份以统一贴纸显示。混合列表统一预留图位，横图保留原比例，缺图仍对齐名称。[关联条目示例](http://localhost:3250/zh-hans/dev/design?section=patterns#relations)

### 列表与比较

- [工具栏](src/features/wiki-pages/list-page/toolbar.tsx)左侧放搜索和筛选，右侧放排序和视图。收进菜单或抽屉时只保留一个入口，筛选按钮只统计其中的选项。窄屏先收起文字，再合并选项，必要时搜索独占一行。
- 多组条件用[筛选抽屉](src/features/wiki-pages/list-page/filter-sheet.tsx)，底部固定清除和查看结果。少量单选直接展示选项与联动数量。增删条件时保持标题、选项和滚动位置稳定。
- [摘要](src/features/wiki-pages/list-page/filter-summary.tsx)常驻一行，依次展示总数、可滚动的条件和清除操作。清除筛选保留搜索词和排序。加载、空结果与正常状态保持列表起点一致。[列表示例](http://localhost:3250/zh-hans/dev/design?section=patterns#list)
- [卡片网格](src/features/wiki-pages/list-page/grid-layout.ts)统一同类条目的列数、间距和骨架。同排图像和标题起点对齐，单品名称预留两行，角色与宽卡自然换行。副标题另起一行，最多两个字段。优先保留当前比较项和单位，省略次要字段时一起省去分隔符。
- [稀有度](src/features/omnidex/display/rarity.tsx)在详情用星标和名称，在表格用贴纸底色区分，在筛选中用色点和名称对照。[季标](src/features/seasons/marks.tsx)按物品身份统一，供货条件另看报价。季标与条目各自可聚焦和点击，提示季名，能直达唯一奖励来源时附上目标栏目。
- 唯一收获物、创想卡或秘方可用[角标贴纸](src/features/omnidex/display/item-with-corner-sticker.tsx)直达。多个同等重要的奖励并列展示。效果图与贴纸指向同一物品时共用入口。邂逅星屿的[友邻头像](src/features/starsea/islet-card.tsx)逐个直达友邻并提示姓名。[卡片示例](http://localhost:3250/zh-hans/dev/design?section=patterns#cards)
- 列表和成员搜索覆盖关联对象的名称和别名，按主体计数。省略贴纸时仍可用创想卡名搜索家具、用秘方名搜索菜肴。邂逅星屿支持按友邻姓名、昵称和英文名搜索。
- [结果表格](src/features/wiki-pages/list-page/results-table.tsx)与卡片共用页面滚动区。表头吸顶，横滚时固定首列和上方操作区。首屏和箭头翻页展示完整列，手势可自由滚动。固定列不透底，焦点完整可见。常用比较项放在名称旁，合并字段保留独立排序。[表格示例](http://localhost:3250/zh-hans/dev/design?section=patterns#tables)
- 详情短表用 [DetailComparison](src/features/wiki-pages/detail-page/comparison.tsx)。窄屏按行标题分组，可缩短列名或省去自明的标签。空字段在宽屏留占位，窄屏收起。定位行内锚点时高亮整行。

### 详情与工具

- [详情](src/features/wiki-pages/detail-page/layout.tsx)左图右文。窄屏方图与标题并排，横图置于标题上方，目录移到顶栏。概览短字段两两并排，长文本、关联项及落单字段占整行。字段名已说明计数含义时直接显示数字。空字段随组收起，矮屏取消章节内吸顶。
- [集合成员](src/features/wiki-pages/detail-page/relation-grid.tsx)和同组成员用自适应贴纸网格，用途和候选用图文行。长列表可以收起，搜索覆盖整组，清空后恢复展开状态。
- [阶段变化](src/features/wiki-pages/detail-page/sequence.tsx)只用箭头连接已确认的先后关系，仅能确认归属时并列展示。窄屏按完整阶段横滚并优先露出当前项。收获物高亮对应植株，当成熟形态与收获物一一对应时合并展示。
- [奖励条目](src/features/entry-relations/reward-item.tsx)保留名称、数量和目标。单项奖励、条件和兑换消耗放入概览，多个来源需要对照或展开时再独立成章。同档普通礼和季卡礼各自定位，区分首次无额外消耗与该档缺项。
- [双栏工具](src/features/wiki-pages/tool-workspace.tsx)从左到右操作，改选时保留列表位置。窄屏右栏收进抽屉，连续投料时只更新摘要。工具和详情共用杂交图谱与染发色样。
- 地图与图谱共用右上角的[缩放控件](src/ui/components/zoom-controls.tsx)和[视口逻辑](src/features/wiki-pages/use-zoom-viewport.ts)。明确重置为全图还是适应宽度。独立视图用滚轮围绕指针缩放，详情内按住 Alt（Mac 上为 Option）配合滚轮缩放，普通滚轮用于阅读正文。支持触控和鼠标拖动，拖动结束不触发链接。区分选中、搜索命中和当前位置。

## 设计验收

按改动选取路径，在相同主题和宽度下对照共享示例与实际页面。覆盖桌面、窄屏和矮屏，切换明暗主题，使用 `/de/` 检查长词、`/th/` 检查上下附标。交付时说明实测页面、语言、状态和未验范围。

| 检查对象   | 推荐路径与观察点                                                                                                                                               |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 主题与组件 | [设计系统](README.md#本地开发)对照常用纸面，普通文字对比度至少 4.5∶1，焦点环与相邻底色至少 3∶1。比较内页、卡片、浮层中的尺寸、选中、禁用、错误和焦点。         |
| 导航与首屏 | 首页 → 图鉴 → 工具。检查侧栏收放、抽屉关闭、矮屏末项和焦点返回。按[网站应用](README.md#seo-与首屏渲染)延迟脚本加载，核对首行、滚动条、地图点位和连线。         |
| 浏览与比较 | 植物和商店增删筛选、切换布局、刷新。检查首尾行、固定列、翻列、长名称和多项溢出。工作台对照正常、加载、空结果和失败重试。                                       |
| 详情与返回 | 从列表进详情，再进关联项并返回。对照种子、套组、小栖地的图文与友邻短表。直达章节、展开候选、搜索再清空，核对阅读位置、缺图和空字段。                           |
| 工具联动   | 鲜花详情打开杂交和染发，检查选择、图谱拖动与返回。配肥连续添加原料，染发切换查法，抽屉打开时加宽窗口。星海跨区定位、缩放、切换视图并返回，核对结果范围和位置。 |
