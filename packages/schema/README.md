# 共享数据契约

提取器、资源发布器和网站直接导入 `@loomix/schema` 的 TypeScript 源码。按领域选择[导出入口](package.json)，项目命名见[领域术语表](../../GLOSSARY.md)。

## 修改领域数据

- 共享结构和引用约束由所属领域维护，跨领域关系交给[资料集校验](src/dataset/index.ts)。准入依据、候选和解析诊断留在提取记录中。网站特有的假设由[网站应用](../../apps/website/README.md#发布契约检查)验证。
- 从属资料内嵌在所属实体中，关系只存一个方向，消费方按需反查。玩法标签只存直接引用，祖先由[标签树](src/gameplay-tags/index.ts)推导。
- `dataset.catalog` 包含仅供引用物品。跨语言关联使用稳定标识。数值保留可计算的形式，单位由展示层处理。按字段语义区分未知、确认缺失和空集合。

## 市集行情

[市集类型](src/market/index.ts)仅供网站与独立采集服务交换运行时样本。区服沿用 [GameServer](src/common/game-servers.ts)。动态行情和联系方式不进入资料集、网站资源或公开下载。请求与时效约束见[好星友市集](../../apps/market/README.md#查询与补采)。

## 资料集、图片与发布

[网站资源清单](src/website-resources/index.ts)覆盖全部[资源语言](src/website-resources/views.ts)。各语言共用提取结果 ID 和客户端来源，`context.locale` 与目录一致。[搜索索引](src/website-resources/search-index.ts)与页面文档对应同语言的资料集。

- **页面文档**　优先复用已有标识和关联，按独立加载需求权衡计算成本与传输体积。[websiteViewPaths](src/website-resources/views.ts) 定义逻辑路径，清单的 `views.files` 记录实际文件。多份详情文档可共用一个[万象收藏详情分片](src/website-resources/omnidex-shards.ts)及片内图片表。各语言独立分片，按目标语言定位。
- **图片与视频**　各语言共用[图片索引](src/assets/index.ts)和[视频库存](src/website-resources/life-guide.ts)。图片按身份与用途查找。[生活指南](src/life-guide/index.ts)用原片摘要 `video` 匹配 `video-inventory.json` 的 `assetId`，用库存的 `sha256` 定位 MP4。封面用原片摘要和 `video-poster` 查图片索引。

资料集格式和网站资源格式分别演进。打包、校验与读取只支持当前网站资源格式。结构变更时更新受影响的格式版本、生成器、投影、校验器和读取器，移除旧结构与转换逻辑。按[客户端资源提取](../../tools/extraction/README.md#提取打包与本地安装)重新打包安装，按[贡献指南](../../CONTRIBUTING.md#提交前检查)验收。

[公开 JSON Schema](src/dataset/json-schema.ts) 描述下载文件的结构、字段含义与引用目标。资料集校验负责检查跨记录引用与唯一性。[英文指南模板](../../apps/website/scripts/templates/README.md#data-conventions)说明跨字段用法、计算方法与适用范围。调整字段或精简指南时，对照[生成器](../../apps/website/scripts/dataset-documents.ts)输出的 `/datasets/schema.json` 和 `/README.md` 核实说明是否完整。
