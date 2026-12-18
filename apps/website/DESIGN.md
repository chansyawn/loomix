# 网站视觉设计

> **维护范围** 维护跨页面的设计原则、组件选择和人工验收方法。具体样式与尺寸以主题和共享组件为准。

## 设计原则

网站采用轻手帐风格，延续游戏的美术气质。玩家要能一眼认出物品、比较数据、找到下一步操作。优先用间距和对齐划分内容，减少对边框和大块底色的依赖。

装饰的丰富程度随信息密度变化。首页封面和独立插画可以用胶带、手绘轮廓或轻微倾斜营造剪贴簿的感觉。图鉴让物品本身成为视觉焦点，沿游戏原图的轮廓加一圈浅色描边，呈现贴纸感。表格、筛选区和工具面板少用装饰，文字、数字和控件保持水平。装饰不增加操作入口，动效尊重用户减少动态效果的偏好。

## 主题

[全局主题](src/app/styles.css)统一明暗配色、字体和圆角，提供纸张点阵 `journal-paper`、高亮笔 `journal-marker` 和贴纸 `journal-sticker`。调整页面底色时，同步核对[首屏主题色](src/app/root-document.tsx)与[安装背景](src/features/install-app/manifest.ts)。

- **配色**　以暖色纸张和墨色文字为基调。蜂蜜黄用于选中或强调，叶绿色标识文字链接。稀有度、花色和色卡保留游戏中的颜色含义。
- **排版**　正文和控件以 `text-sm`、常规字重为主，补充信息用 `text-xs`。标题和条目名用圆润的 `font-heading`，名称和分组标题可适度加粗。用于比较的数值采用 `tabular-nums`，同列对齐。
- **间距**　用距离表达内容的关联程度。紧密关联的图文优先用 `gap-1` 或 `gap-2`，内容组之间用 `gap-4`，章节之间用 `gap-6`。

## 基础组件

[基础组件](src/ui/components/)基于 shadcn 和 Base UI，统一通用控件的外观及悬停、焦点、选中和禁用等状态。优先使用主题、已有变体和组件组合。只有各处都适用的行为或样式才放进基础组件。

例如，[TableHeader](src/ui/components/table.tsx)统一表头底色，固定列与表头的交点保持不透明。正文行高取决于要比较的内容，由相应的业务组件管理。

## 业务组件

不同页面展示同一种内容或提供同一种操作时，优先复用对应的业务组件。阅读任务或数据形态确实不同时，再由功能页处理差异。

- **跳转**　详情之间用 [EntryLink](src/features/entry-relations/links.tsx) 保留来源。纯文字链接复用 `textLinkClass`，标签用 `TagLink`，图文条目用 [GameplayRelationItem](src/features/entry-relations/gameplay-relation-item.tsx)。同一组内容中，指向同一目的地的元素合并为一个可聚焦入口。
- **筛选**　用[列表工具栏](src/features/wiki-pages/list-page/toolbar.tsx)组织搜索、筛选与视图切换。网格和表格共用筛选结果，切换视图时保留筛选条件。
- **表格**　[结果表格](src/features/wiki-pages/list-page/results-table.tsx)让正文、加载占位和虚拟滚动估算共用基准行高。多行报价和较长的译文可以撑开行，避免截掉区分条目所需的信息。
- **网格**　[网格布局](src/features/wiki-pages/list-page/grid-layout.ts)统一列数和间距。同类卡片共用图像比例和标题预留区，骨架与正文尺寸一致。对照[物品卡片](src/features/omnidex/display/item-display-card.tsx)，检查名称长短不一或缺少副标题时的对齐。

## 页面布局

用[页面框架](src/features/wiki-pages/page-frame.tsx)、[页签](src/features/wiki-pages/page-tabs.tsx)和[详情章节](src/features/wiki-pages/detail-page/chapter.tsx)统一页面层次。功能页根据玩家的阅读顺序安排字段和操作，只保留会影响理解或操作的说明。

空间紧张时，先减少装饰和重复说明，再重排次要字段，保留可区分条目的名称、数值、单位和操作状态。出现大片空白时，先检查列数、内容分组和固定高度。按[网站应用](README.md#路由与布局)选择滚动区域，确保短内容紧凑、长内容可达。

## 设计验收

先选一个同类页面作参照，说明这次差异解决了什么阅读或操作问题。修改共享样式后，在相同宽度和主题下并排检查不同调用方。按改动范围选择以下路径复核。

- **浏览与比较**　从 `/zh-hans/plants?layout=grid` 切到 `layout=table`，再看 `/zh-hans/shops/glenns-goods`。比较标题、筛选、表头、图文基线和数字对齐。滚动长列表时检查固定列、首尾行和加载切换。
- **跳转与返回**　从植物进入苹果详情，再打开关联菜肴，返回列表。检查焦点可见、入口可辨、筛选和阅读位置保留。用 `/zh-hans/hair-dyeing` 对照密集工具的选中态。
- **多语言与边界状态**　覆盖桌面和窄屏、明暗主题。把同一 URL 的语言前缀换为 `/de/` 和 `/th/`，检查长词、上下附标、换行与触控可达性。结合改动检查加载、正常、空结果、缺图或缺字段及大量条目。文案检查见[网站应用](README.md#多语言)。
