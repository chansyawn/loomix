# 共享数据契约

`@loomix/schema` 供提取器、资源发布器和网站直接导入 TypeScript 源码，无需单独构建。按领域选择入口，例如 `@loomix/schema/catalog`。完整导出见 [package.json](package.json) 的 `exports`，项目命名见[领域术语表](../../GLOSSARY.md)。

## 修改领域数据

- 各消费者共用的结构和引用约束放在所属领域，跨领域关系在[资料集校验](src/dataset/index.ts)中检查。客户端准入依据、候选和解析诊断留在提取记录中。网站可见性、分组与命名由[发布契约检查](../../apps/website/docs/release-checks.md)验证。
- 从属资料内嵌在所属实体中，关系只保存一个方向。消费方按需反查，例如从植物查种子时沿种子的成长阶段查找。玩法标签同样只保存直接引用，祖先由[标签树](src/gameplay-tags/index.ts)推导。
- `dataset.catalog` 包含仅供引用物品。跨语言关联保留稳定标识，显示名可随语言变化。数值字段保持可计算，例如生物 `size` 保存范围端点，不含单位。
- 按字段解释 `null`。制作配方的 `materials: null` 表示材料未知，已知时至少有一项。友邻房屋的 `upgrade: null` 表示该阶段未配置升级要求。[制作配方](src/catalog/recipes.ts) · [友邻房屋](src/neighbors/index.ts)

购买报价的直接交付物、货币与价格条件见[购买报价契约](src/catalog/purchase.ts)。收录条件见[业务确认与调查](../../tools/extraction/docs/business-investigation.md#购买报价)。

出售渠道和金额结构见[出售价格契约](src/catalog/sell-price.ts)。收录与证据边界见[业务确认与调查](../../tools/extraction/docs/business-investigation.md#出售价格)。

## 资料集、图片与发布

[网站资源清单](src/website-resources/index.ts)须覆盖全部[资源语言](src/website-resources/views.ts)。各语言的资料集共用提取结果 ID 和客户端来源，`context.locale` 与目录一致。[搜索索引](src/website-resources/search-index.ts)与页面文档须对应同一语言的资料集。图片按身份与用途引用，各语言共用[图片索引](src/assets/index.ts)。

[`websiteViewPaths`](src/website-resources/views.ts) 列出逻辑文档路径，清单的 `views.files` 列出实际文件。一个[万象收藏详情分片](src/website-resources/omnidex-shards.ts)可以包含多个逻辑文档，条目保留各自的路径，共用片内图片表，读取单个详情无需下载全站索引。各语言独立分片，不能假设边界相同。

资料集格式和网站资源格式分别演进。变更时核对受影响的版本、生成器、校验器与读取器，重新打包并安装本地资源。公开版本按[CI/CD 与部署](../../DEPLOYMENT.md#资源更新流程)切换。
