# 共享数据契约

`@loomix/schema` 供提取器、资源发布器和网站直接导入 TypeScript 源码，无需单独构建。按领域选择入口，例如 `@loomix/schema/catalog`。完整导出见 [package.json](package.json) 的 `exports`，项目命名见[领域术语表](../../GLOSSARY.md)。

## 修改领域数据

- 各消费者共用的结构和引用约束放在所属领域，跨领域关系在[资料集校验](src/dataset/index.ts)中检查。客户端准入依据、候选和解析诊断留在提取记录中。网站特有的假设由[网站应用](../../apps/website/README.md#发布契约检查)验证。
- 从属资料内嵌在所属实体中，关系只保存一个方向。消费方按需反查，例如从植物查种子时沿种子的成长阶段查找。玩法标签同样只保存直接引用，祖先由[标签树](src/gameplay-tags/index.ts)推导。
- `dataset.catalog` 包含仅供引用物品。跨语言关联保留稳定标识，显示名可随语言变化。数值字段保持可计算，例如生物 `size` 保存范围端点，不含单位。
- 按字段语义区分未知、确认缺失和空集合，避免用统一默认值替代。

## 资料集、图片与发布

网站派生资料按页面读取需求组织。优先复用已有标识、关联和索引，避免重复保存可直接推导的数据。决定是否预计算或重复存储时，权衡页面独立加载的需求、计算成本与传输体积。

[网站资源清单](src/website-resources/index.ts)须覆盖全部[资源语言](src/website-resources/views.ts)。各语言的资料集共用提取结果 ID 和客户端来源，`context.locale` 与目录一致。[搜索索引](src/website-resources/search-index.ts)与页面文档须对应同一语言的资料集。图片按身份与用途引用，各语言共用[图片索引](src/assets/index.ts)。

[生活指南](src/life-guide/index.ts)的 `pages` 按目录顺序平铺。`categoryId` 与 `groupId` 共同确定篇目，`id` 指向默认分页。`touch` 为当前语言的完整触屏差异版，值为 `null` 时使用 `keyboard`。按顺序读取 `body` 文本片段，`key` 标记的按键名由界面本地化。

设备内容的 `video` 为原始 MPEG-1 视频流的 SHA-256，缺少演示时为 `null`。各语言共用一份 [视频库存](src/website-resources/life-guide.ts) `video-inventory.json`。用 `video` 匹配库存的 `assetId`，用该行的 `sha256` 定位 MP4。同一 `assetId` 配合 `video-poster` 用途在图片索引中定位封面。页面文档直接提供两个文件路径、宽高和毫秒时长。清单的 `views.videoInventory` 记录库存摘要，空库存写入 `[]`。

[`websiteViewPaths`](src/website-resources/views.ts) 列出逻辑文档路径，清单的 `views.files` 列出实际文件。一个[万象收藏详情分片](src/website-resources/omnidex-shards.ts)可以包含多个逻辑文档，条目保留各自的路径，共用片内图片表，读取单个详情无需下载全站索引。各语言独立分片，不能假设边界相同。

资料集格式和网站资源格式分别演进。打包、校验与读取只支持当前网站资源格式。结构变更时更新受影响的格式版本、生成器、投影、校验器与读取器，移除旧结构和转换逻辑。按[客户端资源提取](../../tools/extraction/README.md#提取打包与本地安装)重新打包并安装本地资源。发布前后的验证顺序见[提交前检查](../../CONTRIBUTING.md#提交前检查)。

[公开 JSON Schema](src/dataset/json-schema.ts) 描述下载文件的输入结构。调整领域或字段含义时，复核英文领域说明、字段引用说明和[网站模板](../../apps/website/scripts/templates/README.md)中的 Data conventions。自动检查覆盖顶层领域说明的完整性及两份产物的一致性，含义是否准确仍需人工确认。跨记录引用、唯一性和解析后的派生值仍由资料集解析与校验逻辑处理。
