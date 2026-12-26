# 网站视觉设计

> **维护范围** 记录跨页面的视觉取舍、组件选择和人工验收方法。具体尺寸、配色和状态以共享实现为准，交互示例见[本地设计系统](README.md#本地开发)。

## 设计原则

采用轻手帐风格，让玩家先认出物品、读懂数值、找到操作。首页和独立插画可以用缝线、手绘轮廓与轻微倾斜。图鉴突出原图，表格、筛选和工具面板减少装饰，文字与控件保持水平。装饰不增加操作入口。

先对照同类页面，按阅读顺序分组，用间距和对齐区分层次。出现大片空白时先检查列数、分组和固定高度。空间不足时先省去重复说明，保留名称、区分条目的信息、数值、单位和操作状态。

宽高分别适配到 **320 CSS 像素**，页面不强制最小宽高。优先复用断点，按可用空间重排、收纳次要操作或局部滚动。同组控件保持同档尺寸，避免逐项缩放。更小的视口保持基本内容可达。

## 样式组织

先复用组件。元素自身的布局和简单状态用 Tailwind，多个元素随同一断点重排或联动时，把规则集中到功能目录的 CSS Module，正文和加载占位共用。模块内优先写原生 CSS、引用主题变量，运行时的坐标、尺寸和颜色由组件传入。

[全局入口](src/app/styles.css)组装主题、基础规则和全站组件的样式。跨场景的视觉效果放在[共享样式](src/ui/styles/)，需要组合时用 `@utility`。专属样式跟随组件，共同的结构和交互由组件封装。

## 主题

[全局主题](src/ui/styles/theme.css)管理明暗配色、字体、圆角和阴影，[手帐样式](src/ui/styles/journal.css)提供装饰。共性问题在共享实现中处理。侧栏、星图的专属配色留在对应模块，稀有度、花色和色样保留游戏含义。

| 用途 | 选择                                                                                                                                                                                          |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 纸面 | 章节直接排在 `background` 上，独立信息组用 `card`，表头、输入区和浅底标签用 `muted`。亮色逐级加深，暗色逐级提亮。确需边界时用 `border`。                                                      |
| 文字 | 正文和链接默认用 `foreground`，辅助信息用 `muted-foreground`，错误和破坏性操作用 `destructive`。链接悬停、聚焦或按下时统一变为 `link`。                                                       |
| 交互 | [控件样式](src/ui/styles/control.css)管理主操作、悬停、按下与选中。手绘底色用 `journal-shape`，平整的整行入口用 `control-row`。聚焦用 `control-focus`，紧贴裁切边缘用 `control-focus-inset`。 |
| 阴影 | 普通卡片只铺底色，应用图标和手帐卡片用 `shadow-paper`，薄边照片用 `drop-shadow-photo`。浮层靠投影分层，提示用 `shadow-tooltip`，其余用 `shadow-popup`。                                       |

- **排版**　按[阅读用途](src/ui/styles/typography.css)选用 `type-page`、`type-section`、`type-title`、`type-name`、`type-body`、`type-caption` 或 `type-reading`，保留自带行高。标题与名称共用字体，主题按页面语言优先选用对应的系统圆体，缺少时沿用正文字体。居中标题的前置图标与首行文字一起居中，续行独立居中。左对齐的图文列表为图标预留独立列。比较数值加 `tabular-nums`。
- **标记**　荧光笔 `journal-marker` 加在包裹文字的行内元素上，换行时逐行绘制。正文链接用 `inline-link`，纯文字条目用 `link-underline` 保留浅实线。图文入口的名称用 `link-label`，图文与标签混排时沿用各自的常态样式和交互反馈。章节跳转用 `chapter-link` 配右箭头。
- **提示**　术语、数值、章节和表头的补充说明统一用 [HintTooltip](src/ui/components/tooltip.tsx)，在对应文字下画浅虚线，支持悬停、键盘聚焦和轻触。详情章节通过 `hint` 传入说明，表头收起时把入口移到组内可见文字上。图文混排用 `data-hint-label` 标出需要虚线的文字。省去与正文重复的说明，截断名称仅保留省略号。
- **间距**　紧密图文优先 `gap-1` 或 `gap-2`，组间 `gap-4`，章节间 `gap-6`。工具栏按外缘对齐，透明控件保留内边距。折叠标题、内容和选项按可见文字对齐，点击区向两侧延伸。按悬停底色、描边和焦点的实际轮廓复核留白。
- **贴纸**　[ResourceImage](src/features/resources/resource-image.tsx) 的列表主图、详情大图和小贴纸分别用 `card`、`tile` 和 `sticker`。大图用 `journal-sticker`，标志和小头像用 `journal-sticker-sm`。表格小图保留原图，单色符号用 `journal-ink`。封皮等独立装饰面可加 `journal-stitch`。
- **反馈**　整行或整格入口整体反馈，贴纸入口复用[主图上浮和色斑绽开](src/ui/styles/artwork.css)。上浮距离随图高缩放，最大为 0.25rem。叠有独立入口时用 `group/artwork` 让主图和角标共用位移，悬停或键盘聚焦任一入口时一起上浮，移到角标时只放大该角标的 `artwork-corner` 图案。名称按各自入口反馈，文字位置、焦点环和点击区保持稳定。触屏保留按下反馈，尊重减少动态效果偏好。框架收放时正文按最终宽度一次排版。

修改纸面时同步核对[首屏主题色](src/app/root-document.tsx)和[安装背景](src/features/install-app/manifest.ts)。

## 基础组件

[基础组件](src/ui/components/)基于 shadcn 和 Base UI。工具栏、表单用默认尺寸，密集区域用 `sm`。纯图标用 `iconOnly` 并提供可访问名称。焦点、选中和错误应能同时辨认。

### 选择与操作

- [Tabs](src/ui/components/tabs.tsx) 切换独立内容或任务，[ToggleGroup](src/ui/components/toggle-group.tsx) 切换同一内容的呈现方式或局部选项。缩小结果范围用筛选，高频单选用 [ListChoiceToggle](src/features/wiki-pages/list-page/choice-filter.tsx)，选项多时用 [Select](src/ui/components/select.tsx)。
- [Button](src/ui/components/button.tsx) 执行操作，默认透明。主操作用 `primary`，破坏性操作用 `destructive`。[Badge](src/ui/components/badge.tsx) 展示属性、计数或已选条件。可操作时用 `render` 渲染链接或按钮，可移除时显示 ×，整枚可点。
- [Accordion](src/ui/components/accordion.tsx) 分隔可展开的组。独立操作放在标题按钮旁。单开目录需要保留各组标题时用 `contained`。
- 平铺选项用 [RadioGroup](src/ui/components/radio-group.tsx) 单选、[CheckboxField](src/ui/components/checkbox.tsx) 多选。两者通过 [FieldChoice](src/ui/components/field.tsx) 将名称和数量纳入整行点击区。树形展开按钮独立，同级预留相同位置。
- [Card](src/ui/components/card.tsx) 容纳独立信息组，组内条目用 [Item](src/ui/components/item.tsx)。自定义工具面板复用 [card-panel](src/ui/styles/surface.css)。输入区在内页、卡片和浮层里保持同一底色。
- [Table](src/ui/components/table.tsx) 统一表头、行反馈和虚线分隔。表头与行反馈共用 `muted`，中间留出纸面间隙。窄屏转为字段组后，仅保留组内控件的交互反馈。

### 溢出与浮层

- [OverflowText](src/ui/components/overflow-text.tsx) 优先在两行内展示名称，行内并列限一行。实际截断时才提示全文，链接或按钮用 `OverflowTooltip` 复用入口。详情正文和浮层中的名称自然换行。
- [OverflowList](src/ui/components/overflow-list.tsx) 在表格中最多两行，紧凑字段一行。保留首项，单项优先展示全名。`+N` 指收起的数量，打开后按原序列出全部内容和总数。图文用网格，纯文字自然排列，带数值或说明时逐行展示。
- 默认保留原生滚动条。隐藏滚动条后难以发现溢出，或需要按条目、按列翻动时，才在有隐藏内容的一侧显示[方向按钮](src/ui/components/scroll-button.tsx)。横排页签和标签用 [ScrollStrip](src/ui/components/scroll-strip.tsx)，纵向选项用 [ScrollableMenu](src/ui/components/scrollable-menu.tsx)。优先露出焦点项，其次是选中项。按钮显隐保持内容位置稳定。
- [浮层](src/ui/styles/popup.css)用干净纸面，点阵留在内页。菜单、Select 和 Popover 用单层 `background`，Tooltip 用反色。Dialog 和 Sheet 共用标题、关闭位置和错开的衬纸。抽屉固定首尾时用 `SheetBody` 滚动正文。菜单和搜索结果用底色标出当前指向，用勾号保留已选值。

## 业务组件

### 页面与跳转

- [站点框架](src/features/site-shell/site-layout.tsx)保留深色封皮与点阵内页。手机使用导航抽屉。侧栏固定品牌、「帮助与反馈」和底部工具，只滚动菜单。收起时保留反馈图标，将底部工具并入「更多」。首页与搜索共用 [AppIcon](src/features/site-shell/app-icon.tsx)，域名只在首页署名。
- [顶栏](src/features/site-shell/site-header.tsx)左侧是路径，最右是全站搜索。页面操作通过 `HeaderActionsContext` 挂载 [HeaderAction](src/features/site-shell/header-action.tsx)，筛选排序留在内容区。空间不足时先收起快捷键和按钮文字，路径可从当前页展开。
- [PageFrame](src/features/wiki-pages/page-frame.tsx) 默认以页面名称为主标题。正文以当前条目为主时，通过 `heading` 提供包含唯一 `h1` 的页头，`title` 保留页面名称供辅助技术使用。
- 切换内容页签时新增历史记录，保留目标页签能等价表达的奇季筛选。只切换列表布局时替换当前记录。返回时恢复筛选、布局、说明的展开状态和阅读位置。
- 已列全且可逐项查看详情的集合，省去重复的列表入口。简短的条件和来源直接写明，优先保留能预选对象、带入筛选或定位具体条目的快捷入口。
- 指向生活指南的入口复用 [GuideLinks](src/features/handbook/guide-links.tsx)。列表和工具放在顶栏，详情放在对应章节标题旁。单条显示指南标题并直达分页，多条展开「相关指南」目录，有演示时附封面与时长。无关联时收起入口，简短的条件说明仍放在字段旁。
- 详情用 [EntryLink](src/features/entry-relations/links.tsx) 保留来源，标签用 `TagLink`。季标和友邻头像等独立小图入口用 `EntryIconLink`，让提示和可访问名称一致。同组同目的地的图文合为一个可聚焦的链接，独立操作放在链接外。章节入口放在标题旁，字段入口紧跟内容。从详情打开工具时带入当前选择。
- [详情锚点](src/features/wiki-pages/detail-page/use-reading-section.ts)默认只定位。跨页指向具体字段或条目时，用 `highlightAnchor` 或 `data-anchor-highlight` 让目标行的底色短暂渐隐，展开的候选列表保持原样。
- [GameplayRelationItem](src/features/entry-relations/gameplay-relation-item.tsx) 默认用 `row`，表格主列用 `primary`，行内并列用 `inline`，展开后用 `lines="all"`。物品传入 `itemId`，由 [ItemSticker](src/features/omnidex/display/item-sticker.tsx) 统一收小道具原图，保留图位、稀有度底色和点击范围。悬停或键盘聚焦时，贴纸与名称同步反馈。混合列表参照[搜索缩略图](src/features/global-search/thumbnail.tsx)统一预留图位，横图保留原比例，缺图仍对齐名称。
- [确认状态](../../GLOSSARY.md#确认状态与来源)按具体结论展示。已确认的内容直接显示，推算数值在列表可用约号，详情用「推算」，规则或对应关系用「推断」。依据不足时标「待确认」，只显示可核实的部分。若两份依据有冲突，并列标明各自的值。
- [ConfirmationBadge](src/features/wiki-pages/confirmation-badge.tsx) 紧跟字段或组标题，共享同一前提时只标一次。点击或轻触可查看原因与适用范围，避开整行链接和折叠触发区。需要标明社区等资料来源时用同文件的 ExplanationBadge，来源与确认状态分别表达。

### 列表与比较

- [工具栏](src/features/wiki-pages/list-page/toolbar.tsx)左侧放搜索和筛选，右侧放排序和视图。常驻条件收进菜单或抽屉时只保留一个操作入口，筛选按钮只统计其中的选项。窄屏先收起文字，再合并选项，必要时搜索独占一行。
- 多组条件用[右侧筛选抽屉](src/features/wiki-pages/list-page/filter-sheet.tsx)，底部固定清除和查看结果。少量单选组直接展示[选项与联动数量](src/features/wiki-pages/list-page/choice-filter.tsx)。[图鉴筛选面板](src/features/omnidex/filters/filter-panel.tsx)优先展开已选组，增删条件保持标题、选项和滚动位置稳定。
- [摘要](src/features/wiki-pages/list-page/filter-summary.tsx)常驻一行，依次展示总数、可滚动的条件、清除操作。数值、缺失值和层级标签保留上下文。清除筛选保留搜索词和排序。加载、空结果与正常状态保持列表起点一致。
- [卡片网格](src/features/wiki-pages/list-page/grid-layout.ts)按类型统一列数、间距和骨架。单品名称预留两行，角色与宽卡自然换行。同排图像和标题起点对齐。副标题另起一行，最多两个字段，用「·」分隔。优先完整展示当前比较项和单位，省去次要字段时一起省去分隔符。
- [稀有度](src/features/omnidex/display/rarity.tsx)在详情标题前用星标，标题下保留稀有度名称。[贴纸色块](src/features/omnidex/display/rarity.css)以半透明颜色叠在所在区域的底色上，紧凑贴纸加深并扩大色块。表格用贴纸底色区分，横图条目在物品名称下展示稀有度或业务备注。筛选选项用色点和名称对照。
- [季标](src/features/seasons/marks.tsx)表示条目与具体奇季的关联。同一物品在图鉴、食材和商店报价中按物品 ID 取相同的季标，商店的供货条件另看报价。多个奇季各自保留入口。
- 季标和条目各自可聚焦和点击。卡片的季标对齐主图色斑或照片的左上角，表格叠放在缩略图左上角，随主图上浮。悬停或聚焦时用 Tooltip 显示季名，能[直达唯一奖励来源](src/features/seasons/search.ts)时附上目标栏目。详情中的季名标签进入概览。区域名已包含季名时配季标图案。角色与宽卡沿用主图、标题和副标题的三行子网格。
- [邂逅星屿](src/features/starsea/islet-card.tsx)的友邻头像用 [RelationIconLinks](src/features/entry-relations/relation-icon-group.tsx) 逐个直达友邻，悬停和聚焦提示姓名。卡片中放在照片右上角，沿用小贴纸描边，多人可轻微叠放。表格中并排显示。
- 需要直达唯一的收获物、创想卡或秘方时，用 [ItemWithCornerSticker](src/features/omnidex/display/item-with-corner-sticker.tsx) 将其贴在主图右下角。套组和同套组成员共用展示规则。附属入口高度重复或图位已用于工具操作时可省略贴纸。多个附属物品或同等重要的奖励并列展示。
- 贴纸沿用物品稀有度底色，提供可访问名称，提示放在整项外侧。两个入口各自聚焦，效果图与贴纸指向同一物品时改用 `CornerStickerArtwork` 共用入口。
- 列表和成员搜索覆盖关联对象的名称和别名，按主体计数。省略贴纸时仍可用创想卡名搜索家具、用秘方名搜索菜肴。邂逅星屿支持按友邻姓名、昵称和英文名搜索。
- [结果表格](src/features/wiki-pages/list-page/results-table.tsx)和卡片共用页面滚动区。纵向滚动条靠内页右缘，横向翻列以居中内容区为准。仅表头吸顶，横滚时固定首列和上方操作区。首屏和箭头翻页展示完整列，手势可自由滚动。固定列不透底，焦点完整可见。
- 按[共享列宽](src/features/wiki-pages/list-page/table-columns.tsx)把常用比较项放在名称旁，类别等放在名称下。合并字段保留独立排序。正文、占位和虚拟列表共用基准行高，仅需完整对照的多笔报价等内容撑开行。
- 详情短表用 [DetailComparison](src/features/wiki-pages/detail-page/comparison.tsx)。窄屏按行标题分组，长列名可用 `shortLabel`，内容自明时设为 `null` 让字段占整行。空字段返回 `null`，宽屏显示占位，窄屏收起。行内有独立锚点时用 `data-anchor-context` 标明所属行，由详情页定位整行并高亮目标。

### 详情与工具

- [详情](src/features/wiki-pages/detail-page/layout.tsx)统一左图右文。窄屏方图与标题并排，横图置于标题上方，目录移到顶栏。概览短字段两两并排，长文本、关联项及落单字段占整行。字段名已说明计数含义时直接显示数字。空字段随组收起。矮屏取消章节内吸顶。
- [集合成员](src/features/wiki-pages/detail-page/relation-grid.tsx)和各详情中的同组成员共用 [`relationGrid.members`](src/features/entry-relations/grid.ts) 的自适应贴纸网格，用途和候选用图文行。长列表可以收起，搜索覆盖整组，清空后恢复展开状态。
- [阶段变化](src/features/wiki-pages/detail-page/sequence.tsx)按顺序并排，用箭头连接已确认的先后关系，只有归属依据的形态并列展示。窄屏按完整阶段横滚并优先露出当前项。[成长阶段](src/features/plants/growth-section.tsx)用整项底色标出当前阶段，与箭头留出间距。查看收获物时高亮对应植株所在的阶段。种子的全部成熟形态与收获物一一对应时，合并到成熟形态展示，概览数量定位到该组。
- [奖励条目](src/features/entry-relations/reward-item.tsx)沿用关联项的名称、数量和目标。单项奖励、获取条件和兑换消耗放进相应条目或卡片的概览，多个来源需要对照或展开时再独立成章。展示型奖品仅展示内容。兑换表保留同档普通礼和季卡礼各自的定位，并区分首次无额外消耗与该档缺项。
- [双栏工具](src/features/wiki-pages/tool-workspace.tsx)从左到右操作，改选时保留列表位置。窄屏右栏收进抽屉，连续投料时只更新摘要。工具和详情共用[杂交图谱](src/features/plants/flower-breeding.tsx)与[染发色样](src/features/hair-dyeing/palette.tsx)。
- 地图与图谱共用右上角的[缩放控件](src/ui/components/zoom-controls.tsx)和[视口缩放逻辑](src/features/wiki-pages/use-zoom-viewport.ts)，明确重置是全图还是适应宽度。独立地图和图谱用滚轮围绕指针缩放，详情内按住 Alt（Mac 上为 Option）配合滚轮缩放，普通滚轮用于阅读正文。支持触控和[鼠标拖动](src/ui/hooks/use-drag-scroll.ts)，拖动结束不触发链接。选中、搜索命中和所在位置保持可辨。

## 设计验收

按改动选取路径，在相同主题和宽度下对照共享示例与实际页面。覆盖桌面、窄屏和矮屏，切换明暗主题，使用 `/de/` 检查长词、`/th/` 检查上下附标。交付时说明实测页面、语言、状态和未验范围。

| 检查对象   | 推荐路径与观察点                                                                                                                                               |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 主题与组件 | [设计系统](README.md#本地开发)对照常用纸面，普通文字对比度至少 4.5∶1，焦点环与相邻底色至少 3∶1。比较内页、卡片、浮层中的尺寸、选中、禁用、错误和焦点。         |
| 导航与首屏 | 首页 → 图鉴 → 工具。检查侧栏收放、抽屉关闭、矮屏末项和焦点返回。按[路由与布局](README.md#路由与布局)延迟脚本，核对首行、滚动条、地图点位和连线。               |
| 浏览与比较 | 植物和商店增删筛选、切换布局、刷新。检查首尾行、固定列、翻列、长名称和多项溢出。工作台对照正常、加载、空结果和失败重试。                                       |
| 详情与返回 | 从列表进详情，再进关联项并返回。对照种子、套组、小栖地的图文与友邻短表。直达章节、展开候选、搜索再清空，核对阅读位置、缺图和空字段。                           |
| 工具联动   | 鲜花详情打开杂交和染发，检查选择、图谱拖动与返回。配肥连续添加原料，染发切换查法，抽屉打开时加宽窗口。星海跨区定位、缩放、切换视图并返回，核对结果范围和位置。 |
