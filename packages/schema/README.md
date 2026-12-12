# 共享数据契约

`@loomix/schema` 供提取器、资源发布器和网站直接导入 TypeScript 源码，无需单独构建。按领域选择入口，例如 `@loomix/schema/catalog`。完整导出见 [package.json](package.json) 的 `exports`，中英文概念见[领域术语表](../../GLOSSARY.md)。

## 修改领域数据

- 各消费者共用的结构和引用约束放在所属领域，跨领域关系在[资料集校验](src/dataset/index.ts)中检查。客户端准入依据、候选和解析诊断留在提取记录中。网站可见性、分组与命名由[发布契约检查](../../apps/website/docs/release-checks.md)验证。
- 从属资料内嵌在所属实体中，关系只保存一个方向。消费方按需反查，例如从植物查种子时沿种子的成长阶段查找。玩法标签同样只保存直接引用，祖先由[标签树](src/gameplay-tags/index.ts)推导。
- `dataset.catalog` 包含仅供引用物品，网站图鉴的可浏览范围由投影决定。物品与配肥原料的 `rarity` 表示品阶。生物 `size` 只保存 `min`、`max` 两个数值，显示单位由界面语言决定。
- 按字段解释 `null`。制作配方的 `materials: null` 表示材料未知，已知时至少有一项。友邻房屋的 `upgrade: null` 表示该阶段未配置升级要求。[制作配方](src/catalog/recipes.ts) · [友邻房屋](src/neighbors/index.ts)

购买报价的直接交付物、货币与价格条件见[购买报价契约](src/catalog/purchase.ts)。收录条件见[业务确认与调查](../../tools/extraction/docs/business-investigation.md#购买报价)。

回收渠道和金额结构见[回收价格契约](src/catalog/recycle.ts)。收录与证据边界见[业务确认与调查](../../tools/extraction/docs/business-investigation.md#回收价格)。

## 资料集、图片与发布

游戏资料集沿用提取结果 ID，线上资源版本另有发布 ID。图片用身份与用途引用，消费方通过[图片索引](src/assets/index.ts)取得对应文件。

本地安装与线上发布共用[网站资源清单](src/website-resources/index.ts)，清单绑定资料文档和图片索引。[网站资源地址配置](../../apps/website/resource-address.json)选择生产构建要读取的版本。更改资源格式时，按[CI/CD 与部署](../../DEPLOYMENT.md#资源更新流程)一起切换契约、网站和资源地址。

清单主语言为 `zh-CN`，`languages` 必须同时声明 `zh-CN`、`zh-Hant`、`en`、`ja`。每个目录的资料集沿用相同的提取结果 ID 和客户端来源，`context.locale` 与目录一致。筛选项分开保存稳定值与本语显示名。

[`websiteViewPaths`](src/website-resources/views.ts) 列出逻辑文档路径，清单的 `views.files` 列出实际文件。仅[万象收藏详情](src/website-resources/omnidex-shards.ts)按语言分片，每片是非空文档数组，各条目保留自己的路径和图片表。其余文件各存放一份文档。

全站搜索随资源包生成每种语言的 `search-index.json`。小栖地名称、要求与摆放提示使用当前语言，英文索引保留简中别名，其余索引保留英文别名，省略与主名相同的值。收录范围、别名和可跳转实体在[索引生成器](src/website-resources/search-index.ts)中维护，输入匹配与排序在[网站搜索模块](../../apps/website/src/features/global-search/search.ts)中维护。
