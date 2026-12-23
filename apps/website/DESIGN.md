# 网站视觉设计

> **维护范围** 维护跨页面的设计原则、组件选择和人工验收方法。具体样式与尺寸以主题和共享组件为准。

## 设计原则

网站采用轻手帐风格，延续游戏的美术气质。玩家要能一眼认出物品、比较数据、找到下一步操作。优先用间距和对齐划分内容，减少对边框和大块底色的依赖。

装饰的丰富程度随信息密度变化。首页封面和独立插画可以用胶带、手绘轮廓或轻微倾斜营造剪贴簿的感觉。图鉴让物品本身成为视觉焦点，沿游戏原图的轮廓加一圈浅色描边，呈现贴纸感。表格、筛选区和工具面板少用装饰，文字、数字和控件保持水平。装饰不增加操作入口。

悬停、按下和键盘聚焦时，清楚标出可操作的范围，保持周围内容稳定。整行或整格操作由入口整体反馈，贴纸入口把反馈集中在图像上。可跳转和静态内容混排时，触屏上也应能分辨入口。

动效优先用位移、裁切和透明度，并尊重用户减少动态效果的偏好。页面框架收放时，让正文按最终宽度一次排版，避免表格和网格随动画逐帧重排。

## 主题

[全局主题](src/app/styles.css)统一明暗配色、字体、圆角和阴影。[手帐样式](src/app/journal.css)提供纸张点阵 `journal-paper` 和高亮笔 `journal-marker` 等共享效果。仅在特定区域使用的颜色和布局由所属模块维护，例如[侧栏配色](src/features/site-shell/sidebar.css)。调整页面底色时，同步核对[首屏主题色](src/app/root-document.tsx)与[安装背景](src/features/install-app/manifest.ts)。

- **纸面**　普通章节直接排在 `background` 上，独立信息组用 `card`，表头、输入区和浅底标签用 `muted`。三层纸面在亮色下逐级加深，在暗色下逐级提亮。浮层与内页共用 `background`，靠投影分层。组内优先用留白分隔，需要明确边界时用 `border`。
- **文字**　正文与链接默认用 `foreground`，补充信息用 `muted-foreground`，错误和破坏性操作用 `destructive`。悬停、键盘聚焦或按下链接时，名称和已有的下划线统一使用 `link`，同一主题下各层纸面共用一种链接色。侧栏和星海地图在各自的深色背景上配色。稀有度、花色和色卡保留游戏中的颜色含义。
- **交互**　主操作、悬停、按下和选中配色由[控件样式](src/ui/components/control.css)统一提供。手绘底色用 `journal-shape`，平整的整行入口用 `control-row`。保留 `ring` 给键盘焦点，常规用 `control-focus`，紧贴滚动或裁切边缘时用 `control-focus-inset`。焦点、选中和错误状态应能同时辨认。
- **排版**　按阅读用途选择[文字样式](src/ui/components/typography.css)。页名和章节用 `type-page`、`type-section`，卡片与浮层标题用 `type-title`，紧凑名称用 `type-name`，正文和补充信息用 `type-body`、`type-caption`，连续阅读的故事和声明用 `type-reading`。图文对齐用容器布局和内边距，保留文字样式自带的行高。用于比较的数值加 `tabular-nums`。
- **文字标记**　行内跳转用 `inline-link`，图文入口的名称用 `link-label`。行内链接、与静态条目混排的链接保留浅实线，交互时下划线只变色，线宽保持不变。补充说明用 `TooltipTrigger` 的 `hint` 短虚线。仅补全截断名称时保留省略号。高亮笔用于强调和状态标记。
- **间距**　用距离表达内容的关联程度。紧密关联的图文优先用 `gap-1` 或 `gap-2`，内容组之间用 `gap-4`，章节之间用 `gap-6`。按可见轮廓判断留白。调整底色或描边后，检查悬停、选中和聚焦时相邻控件的边界是否仍清晰可分。
- **对齐**　工具栏和表单控件按外缘对齐，透明控件保留内边距。折叠标题、展开内容和复选列表按可见内容对齐，整行点击区和悬停底色向两侧延伸。树形选项按层级缩进，同级预留相同的展开按钮位置。两侧留足键盘焦点空间。
- **贴纸**　列表卡片主图和详情大图用 `journal-sticker`，站点标志和友邻小头像用细描边 `journal-sticker-sm`。使用 `ResourceImage` 时，卡片主图、详情大图和小贴纸分别选 `card`、`tile` 和 `sticker`。表格中的小图标保留原图，单色符号用 `journal-ink` 随主题着墨。首页和搜索复用 [AppIcon](src/features/site-shell/app-icon.tsx) 的彩色底板和贴纸边。
- **封皮与缝线**　导航封皮和需要深底衬托的白色线稿共用 `journal-cover`。生日卡和导航封皮等独立装饰面可在定位容器上加 `journal-stitch` 内缝线。
- **阴影**　普通信息卡只用纸面底色。应用图标和手帐卡片用 `shadow-paper` 表现厚度，薄边照片用 `drop-shadow-photo`。浮层用轻微不规则的圆角，提示用 `shadow-tooltip`，其余浮层共用 `shadow-popup`。

## 基础组件

[基础组件](src/ui/components/)基于 shadcn 和 Base UI。[控件样式](src/ui/components/control.css)统一尺寸和交互反馈。同一组控件共用一档尺寸，工具栏和表单用默认尺寸，密集区域用 `sm`。仅含图标时使用 `iconOnly`，保留可访问名称。导航、全站搜索和图文行按内容与操作空间确定高度，为按需出现的操作预留空间。

- [Tabs](src/ui/components/tabs.tsx) 切换独立的内容或任务，用高亮笔标出当前页签。缩小同一份结果的范围时用筛选。横向页签保持单行，切换或调整宽度时优先露出键盘焦点项，其次是选中项。
- 默认保留原生滚动条。隐藏滚动条后难以察觉溢出，或需要按条目、按列翻动时，才在仍有隐藏内容的边缘显示[方向按钮](src/ui/components/scroll-button.tsx)。横排页签和标签用 [ScrollStrip](src/ui/components/scroll-strip.tsx) 按完整条目翻动。纵向选项用 [ScrollableMenu](src/ui/components/scrollable-menu.tsx) 露出选中项和聚焦项，侧栏显式启用方向按钮。按钮显隐不挤动内容，未溢出时滚轮和触控滑动仍能滚动页面。
- [ToggleGroup](src/ui/components/toggle-group.tsx) 切换同一内容的展示方式或局部选项。需要频繁切换的单行筛选用 [ListChoiceToggle](src/features/wiki-pages/list-page/choice-filter.tsx)，空间不足时横向滚动并露出选中项。选项较多时用 [Select](src/ui/components/select.tsx) 收起列表。
- [Button](src/ui/components/button.tsx) 执行操作，默认透明。主要操作用 `primary`，有破坏性的操作用 `destructive`。可输入文字的区域保留常驻底色。
- [Card](src/ui/components/card.tsx) 承载可独立阅读的信息组，组内条目用 [Item](src/ui/components/item.tsx)。需要保留特定布局的工具面板复用[纸面样式](src/ui/components/surface.css)的 `card-panel`。输入框在内页、卡片和浮层中保持相同底色。
- [Badge](src/ui/components/badge.tsx) 标记属性、计数和已选条件，默认浅底，需强调时用 `primary`。静态标签只展示信息。整枚可操作时用 `render` 渲染链接或按钮，保留紧凑的底色和完整的点击区。可移除的标签在末尾显示 ×，点击整枚即可移除。
- [OverflowText](src/ui/components/overflow-text.tsx) 让名称和短属性优先在两行内显示，行内并列项限一行。仅在实际截断时提示全文。链接和按钮用 `OverflowTooltip` 复用原入口，普通文字可轻触查看。详情正文和浮层中的名称自然换行。
- [OverflowList](src/ui/components/overflow-list.tsx) 按可用宽度排列关联项，表格最多两行，详情紧凑字段一行。只有一项时优先展示全名，空间不足时也保留首项预览。`+N` 表示收起的数量，打开后按原顺序展示全部内容和总数。图文条目用自适应网格，纯文字自然排列，带说明或数值的条目逐行展示。
- [Accordion](src/ui/components/accordion.tsx) 用浅色虚线分隔相邻分组，组内选项用留白区分。简短组名用 `AccordionTitle`，展开时在文字下方标记。独立操作放在标题按钮旁。高度受限的单开目录用 `contained` 保留各组标题，只滚动展开组的内容。
- 地图和图谱在右上角共用[缩放控件](src/ui/components/zoom-controls.tsx)，依次放大、缩小、适应视野。最后一项用图标和提示明确是显示全图还是适应宽度。按需显示时保留按钮空间，触屏和键盘聚焦时可见。
- [CheckboxField](src/ui/components/checkbox.tsx) 将复选框、名称和数量组成一个可点击的选项。勾号表示选中，短横表示部分选中。树形选项的展开按钮独立于勾选区域。
- [浮层](src/ui/components/popup.css)使用干净的纸面，点阵留在内页。Popover、Select 和 DropdownMenu 用单层暖纸，高度不足时在浮层内滚动。Tooltip 用反色和轻投影。Dialog 和 Sheet 默认在暖纸下加一层平行错开的浅绿衬纸，抽屉只在朝向正文的一侧露出衬纸。嵌套的菜单保持单层。
- [Dialog](src/ui/components/dialog.tsx) 和 [Sheet](src/ui/components/sheet.tsx) 共用标题和说明样式，标题自动为右上角的关闭按钮留位。正文用常规文字颜色，辅助说明按需添加。抽屉需要固定标题和底部操作时，用 `SheetBody` 承载可滚动的正文。
- 菜单选项与搜索结果用浅底色标出鼠标或键盘当前指向的行。单选和多选菜单用勾号标识已选值，移动焦点时保留勾号。

[Table](src/ui/components/table.tsx) 统一表头底色。长列表用 `results` 变体，表头与正文之间保留一道纸面留白。悬停或键盘聚焦时，整行沿用表头底色，保留两端圆角，与分行虚线留出间距。固定列与表头交叠处保持不透明，键盘焦点框须完整露出。详情内的短表用 [DetailComparison](src/features/wiki-pages/detail-page/comparison.tsx) 组合 `comparison` 变体，窄屏按行标题分组，在每个值旁保留列名。

## 业务组件

不同页面展示同一种内容或提供同一种操作时，优先复用对应的业务组件。阅读任务或数据形态确实不同时，再由功能页处理差异。

- **跳转**　进入详情用 [EntryLink](src/features/entry-relations/links.tsx) 保留来源。标签用 `TagLink`。从详情继续到工具时，沿用当前选择。对应整个章节的入口放在[章节标题](src/features/wiki-pages/detail-page/chapter.tsx)旁，空间不足时换行。对应单个字段的入口紧跟字段内容。同一组内容中，指向同一目的地的元素合并为一个可聚焦入口。价格说明等独立操作放在链接外。
- **图文条目**　[GameplayRelationItem](src/features/entry-relations/gameplay-relation-item.tsx) 默认用 `row` 排列关联项，表格主列用 `primary`，行内并列用 `inline`。空间受限时用 `lines` 控制名称行数，展开后的浮层用 `all` 显示全名。[物品贴纸](src/features/omnidex/display/item-sticker.tsx)的小图色斑略宽于贴图，透出所在行的底色。
- **列表操作**　[列表工具栏](src/features/wiki-pages/list-page/toolbar.tsx)把搜索和筛选放在一起，排序和视图切换靠右。窄屏先收起按钮文字，多组单选可合并到同一筛选菜单，空间仍不足时让搜索框独占一行。各视图共享查询条件，网格和表格共用排序。
- **筛选面板**　[筛选面板](src/features/omnidex/filters/filter-panel.tsx)打开时优先展开已选分组。勾选和清除时保持分组、选项位置和滚动位置稳定。组名旁的计数标签可清除该组，底部保留清空全部筛选和查看结果的操作。
- **结果摘要**　操作栏下方常驻[单行摘要](src/features/wiki-pages/list-page/filter-summary.tsx)，左侧显示结果数，中间的已选条件可以横向滚动，有条件时右侧显示清除按钮。加载、增删条件和结果为空时，列表起始位置保持稳定。标签能独立理解时只显示名称，数值、缺失值和层级分类保留必要的上下文。清除筛选保留搜索词和排序。
- **混合列表**　对照[搜索缩略图](src/features/global-search/thumbnail.tsx)，统一预留图片区，让名称对齐。物品和友邻用小贴纸，系列优先展示成员图，场景插画保留原比例并沿画面加细描边，工具复用首页的彩色应用图标。缺图时保留空位。
- **表格**　[结果表格](src/features/wiki-pages/list-page/results-table.tsx)和卡片共用页面滚动区，切换视图时保持内容宽度和左右边距。标题、页签、工具栏和摘要一起滚出，表头到达顶栏下方时吸顶。横向滚动时，首列、页面标题、页签和工具栏保持横向位置。窄屏首屏和箭头翻页都展示完整列，表头和正文在同一位置为箭头留空，手势可自由滚动。正文、加载占位和虚拟滚动估算共用基准行高，只有需要完整对照的内容（如多条报价）才撑开行。
- **列与排序**　按内容选用[共享列宽](src/features/wiki-pages/list-page/table-columns.tsx)，把常用的比较项放在[名称列](src/features/omnidex/table-columns.tsx)旁，稀有度或类别放在名称下方。[集合成员](src/features/omnidex/collection-columns.tsx)等长列表优先使用剩余宽度，数量按完整数据统计。合并字段时保留各自的值和排序入口，组合表头为一个排序箭头留位。多笔[报价](src/features/shops/purchase-quotes.tsx)按来源和金额逐笔排布，窄屏把来源移到对应金额下方。
- **网格**　[网格布局](src/features/wiki-pages/list-page/grid-layout.ts)按卡片类型统一列数和间距。同排图片与标题起点对齐，骨架沿用相同的图像区。悬停或键盘聚焦时，主图上浮，色斑向外绽开，文字位置保持稳定。减少动效时仅保留名称变色和焦点提示。
- **卡片文字**　图下先放名称，数量、星级等辅助信息在名称下方单独对齐。[角色卡与宽卡的标题](src/features/wiki-pages/list-page/card-caption.tsx)自然换行。副标题最多选两个便于比较的字段，用「·」分隔。单品卡片空间不足时优先保留当前比较项的数值和单位，连同分隔符一起省去次要字段，悬停或聚焦可读全。省去当前页签已说明的信息，没有内容时不留空行。
- **贴纸卡片**　[单品列表](src/features/omnidex/display/item-display-card.tsx)为名称预留两行，短名称垂直居中，副标题保持对齐。路面和道具贴图适当缩小。[角色卡](src/features/wiki-pages/list-page/portrait-card.tsx)展示完整人物。单品和服饰套装的色斑表示稀有度，奇迹使用静态渐变。[友邻](src/features/neighbors/neighbor-card.tsx)按星系配色，星系不明确时用中性底色，文字保留可识别的星系名。
- **宽卡**　[宽卡](src/features/wiki-pages/list-page/wide-card.tsx)保留横向构图。[系列](src/features/omnidex/display/series-card.tsx)按类别选用装饰色，展示最多三张不同的成员贴纸。数量与共同属性以全部成员为准。场景横图用薄纸边，已有异形轮廓的图案保留原形。
- **详情概览**　[概览](src/features/wiki-pages/detail-page/overview.tsx)先展示名称和分类，再展示描述与[字段](src/features/wiki-pages/detail-page/detail-field-list.tsx)。短字段两两并排，多项关联、长文本和落单字段占整行。分组之间用浅色虚线，空字段和空组随内容收起。
- **关联内容**　[成员与用途](src/features/wiki-pages/detail-page/relation-grid.tsx)按阅读目的排布。集合成员用贴纸网格完整列出，用途和[条件候选](src/features/wiki-pages/detail-page/candidate-list.tsx)用图文行，长列表先展示一部分。搜索始终覆盖整组，清空后恢复原展开状态。横图、价格与说明需要更宽的列。
- **阶段变化**　成长过程和房屋变化用 [DetailSequence](src/features/wiki-pages/detail-page/sequence.tsx) 按顺序排列。箭头串联相邻阶段，空间不足时按完整阶段横向滚动。
- **杂交配方**　工具和详情页共用[花卉杂交图谱](src/features/plants/flower-breeding.tsx)。默认展示整个品种的配方，选择目标后只保留相关路线。花朵沿用单品贴纸的稀有度色斑和动效。高亮笔标记目标花色，粗体标记当前详情，悬停或键盘聚焦时突出直接亲本和连线。放大后支持[鼠标拖动](src/ui/hooks/use-drag-scroll.ts)和触控滚动，拖动结束时不触发节点链接。

## 页面布局

[全局框架](src/features/site-shell/site-layout.tsx)沿用深色封皮和点阵内页。桌面内页四边统一使用细毛边，上、右、下三边留白一致。手机正文铺满屏幕，导航抽屉沿用 Sheet 的轮廓和投影，保留深色封皮、同色系衬纸和缝线。

首页和展开的侧栏使用本地化站名，域名只在首页作署名。侧栏站名可自然换行，与[站点标志](src/features/site-info/site-mark.tsx)垂直居中。标志的倾斜和留白由 [SVG 母版](public/logo.svg)统一控制。鼠标悬停时，标志和站名保持原样。

[顶栏](src/features/site-shell/site-header.tsx)左侧保留当前位置和返回路径，全站搜索固定在最右侧。页面级操作通过 `HeaderActionsContext` 挂载到搜索左侧，复用 [HeaderAction](src/features/site-shell/header-action.tsx)。顶栏按可用空间统一收起快捷键和按钮文字，路径放不下时从当前页展开完整层级。筛选、排序等局部操作留在对应内容区。

[侧栏](src/features/site-shell/app-sidebar.tsx)在手机上使用抽屉，窄桌面默认收起，宽桌面默认展开。窗口宽度变化时直接切换布局。用户手动展开或收起后，站内导航和调整窗口宽度都保留选择，刷新后恢复自动模式。手机抽屉单独开关。切换时保持菜单图标的位置稳定。顶部品牌和底部工具固定，只有菜单独立滚动，方向按钮每次滚动半屏。切换栏目或打开抽屉时让当前项完整可见，用户手动滚动时保留浏览位置。收起侧栏或名称被截断时，悬停或键盘聚焦可查看完整名称。

桌面展开时和手机抽屉中的[底部工具](src/features/site-shell/sidebar-tools.tsx)横向均匀分布，首个图标与菜单图标对齐。桌面收起时，工具并入「更多」菜单，给导航保留纵向空间。

[首页](src/features/home/page.tsx)用彩色应用图标帮助玩家发现功能。侧栏和首页共用导航定义，侧栏显示完整名称，桌面图标优先用短名称。按内容区实际宽度安排图标列数，给长译文留出换行空间。

用[页面框架](src/features/wiki-pages/page-frame.tsx)、[页签](src/features/wiki-pages/page-tabs.tsx)和[详情章节](src/features/wiki-pages/detail-page/chapter.tsx)统一页面层次。功能页根据玩家的阅读顺序安排字段和操作，只保留会影响理解或操作的说明。

需要边选边看结果的工具使用[双栏布局](src/features/wiki-pages/tool-workspace.tsx)，从左到右操作，修改选择时保留列表位置。窄屏将右栏收进抽屉。左栏已有明确入口时直接点选打开，否则在底部保留结果摘要。连续投料时只更新摘要。

[染发配方](src/features/hair-dyeing/page.tsx)的两种查法共享当前用花。按色系查时先选色系，再挑配方和鲜花。按鲜花查时先选花位或可染色系，再挑鲜花。工具、鲜花和发型详情共用[圆形色样](src/features/hair-dyeing/palette.tsx)，每组纯色按感知明度由浅到深排列，材质和纹理保留图案。整组选择时只高亮色系名称区，色样底色保持不变。

[星海](src/features/starsea/map-results.tsx)在明暗主题下都用靛蓝星图。暖白线稿表示星屿，薄荷绿表示星门，搜索命中用金色，当前星屿另加手绘圈和名称标记。区域筛选决定查询范围，切换地图只改变查看位置。目录只展开当前区域，跨区搜索平铺命中项。卡片和表格连续展示星屿，跨区时标明归属。预览放在图外，窄屏紧跟地图。仅邂逅的星屿保留所属区域与候选友邻，没有坐标时不推测位置。

[详情页](src/features/wiki-pages/detail-page/detail-page.tsx)共用左图右文的[布局](src/features/wiki-pages/detail-page/layout.tsx)，套组和小栖地的横图也留在主图栏。窄屏时方图与标题并排，横图置于标题上方。原图和可用空间都足够大时，点按横图可查看大图。正文有多个章节时，目录放在主图下方，窄屏改用顶栏入口。章节内的搜索、排序和预览只在本节内吸顶，矮屏随内容滚动。

图标优先与名称对齐，空间不足时把补充信息移到下方，给长译文留出整行宽度。

视口宽度和高度的设计适配下限均为 320 CSS 像素。空间不足时，优先重排内容、收纳次要操作或使用局部滚动，保持同类控件的尺寸和间距稳定。低于下限时保留基本的内容访问能力，无需新增布局变体。页面不强制设置最小宽高。

优先复用已有断点，同一次布局切换共用一个判断条件。精简内容时先减少装饰和重复说明，保留可区分条目的名称、数值、单位和操作状态。出现大片空白时，先检查列数、内容分组和固定高度。按[网站应用](README.md#路由与布局)选择滚动区域，确保短内容紧凑、长内容可达。

## 设计验收

先选一个同类页面作参照，说明这次差异解决了什么阅读或操作问题。调整共享主题时，在[设计系统](README.md#本地开发)分别检查明暗主题的常用配色、控件状态和手帐效果，核对普通文字与实际底色的对比度至少为 4.5∶1。调整共享组件时，比较同一控件在内页、卡片和浮层中的反馈，再用相同宽度和主题并排检查实际页面。

[展示页](src/features/dev/design/page.tsx)直接使用网站组件和数据。新增共享用法时，优先更新能体现差异的现有示例。按改动范围选择以下路径复核。

- **首屏稳定性**　按[网站应用](README.md#路由与布局)延迟加载客户端脚本，对照接管前后的列表首行、滚动条长度、地图点位和图谱连线。名称标注等依赖测量的内容出现时，主体位置应保持稳定。
- **浏览与比较**　从 `/zh-hans/plants` 切到 `layout=table`，刷新后核对布局和筛选条件，切回卡片时检查地址已省略默认布局。对照 `/zh-hans/shops/glenns-goods`，增删筛选条件时检查结果数、工具栏位置和摘要高度。滚动长列表时检查表头、固定列、图文与数字对齐、首尾行和加载切换。
- **全站导航**　从首页进入图鉴，收起侧栏再切换到工具，检查当前项和内容区宽度。在矮屏上确认最后一项可达，从「更多」打开并关闭弹窗，检查焦点返回位置。在手机上确认选择入口后抽屉关闭。
- **跳转与返回**　从植物进入苹果详情，再打开关联菜肴，返回列表。检查焦点可见、入口可辨、筛选和阅读位置保留。用 `/zh-hans/hair-dyeing` 对照密集工具的选中态。
- **星海定位**　在全部区域切换目录分组和星门，核对地图与展开项，确认结果总数不变。按特产跨区定位，放大并拖动后进详情再返回，检查查询、选中项和视野。按区域和仅邂逅筛选，切换卡片与表格，核对筛选摘要和区域信息。
- **详情阅读**　对照种子、套组和小栖地的主图与概览，检查友邻亲密度表格在窄屏的列名。用目录和带锚点的链接定位章节，在菜肴或小栖地里展开候选、搜索并清空，进入关联条目后返回，检查展开状态和滚动位置。
- **工具联动**　从鲜花详情打开杂交和染发工具，核对品种、目标花色和第一种鲜花。返回时检查展开的色系，再进其他鲜花详情确认状态独立。放大杂交图谱后从贴纸开始拖动，单击进入详情，再用面包屑返回，核对图谱视野。在配肥计算器连续添加原料，在染发配方里切换查法、增减第二种鲜花，对照详情页的用量和候选发色。打开抽屉再加宽页面，核对当前选择、预览数值和滚动位置。
- **多语言与边界状态**　覆盖桌面和窄屏、明暗主题。把同一 URL 的语言前缀换为 `/de/` 和 `/th/`，检查长词、上下附标、换行与触控可达性。结合改动检查加载、正常、空结果、缺图或缺字段及大量条目。文案检查见[网站应用](README.md#多语言)。
