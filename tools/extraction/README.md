# 客户端资源提取

在仓库根目录执行命令。已有匹配快照可直接[提取并安装](#提取打包与本地安装)。调查机制见[游戏资料调查](../../.agents/skills/investigate-game-data/SKILL.md)，完整更新流程见[游戏数据同步](../../.agents/skills/sync-game-data/SKILL.md)。

## 首次配置

按[贡献指南](../../CONTRIBUTING.md#本地开发)安装依赖，在根目录 `.env` 中将 `LOOMIX_DATA_ROOT` 设为共享数据目录的绝对路径。首次准备工具需要网络、Git 和归档解压工具，支持平台见 [AnimeStudio 配置](src/client/anime-studio/config.ts)。

生活指南用已授权的无声 MPEG-1 原片。按[原片清单](data/external/life-guide-videos.json)将文件放在 `LOOMIX_DATA_ROOT/media/life-guide/<sha256>.m1v`，用原片摘要命名。打包视频需要支持 `libx264` 的 `ffmpeg` 和 `ffprobe`。

### 准备客户端快照

- 在 Mac 上运行 `vp run @loomix/extraction#client -- download` 下载[锁定版本](client-release.json)的国服 PC 客户端，中断后重跑可续传。
- 已有客户端时，用 `vp run @loomix/extraction#client -- import --source /path/to/client` 导入含 `config.ini` 和客户端数据目录的文件夹。

多个快照匹配时，给 `init` 或 `refresh` 加 `--snapshot <完整 ID>`。官方 CDN 留存有限，保留发布用的只读快照和 ID，便于离线复现。

### 检查客户端更新

用 `vp run --no-cache @loomix/extraction#client -- check` 与最新 `origin/master` 的锁定清单比对，含静默更新。成功且 `changed` 为真时，从本次 `output` 取得候选清单路径。也可用 `vp run @loomix/extraction#client -- resolve --output PATH` 指定输出路径。

用 `vp run @loomix/extraction#client -- download --lock PATH` 下载候选或历史版本。采用新版本时用同一清单更新 [client-release.json](client-release.json)，复核[提取配置](src/profile.ts)和外部资料。

## 提取、打包与本地安装

```sh
vp run @loomix/extraction#refresh -- --install
vp run --no-cache resources verify --local
```

`refresh --install` 将验收通过的资源包安装到当前 worktree。内存紧张时加 `--jobs 1` 串行导出配置和原图。单独更新[外部资料](docs/extraction-requirements.md#外部资料)或[补录物品](src/extraction/source/catalog/supplemental-admissions.json)时沿用锁定快照。发布前后按[贡献指南](../../CONTRIBUTING.md#提交前检查)检查。

已有匹配的资源包和完整上游产物时，以下 `ID` 可填完整标识或准确的目录名。分阶段命令见 `vp run @loomix/extraction#refresh -- --help`。

- `vp run @loomix/extraction#verify -- --resource-package ID` 从客户端重新导出配置，验收整条产物链。
- `vp run @loomix/extraction#install-resources -- --resource-package ID` 安装已有资源包。

## 单独导出多语言资料

有已封存的提取结果时，在仓库根目录执行以下命令。`ID` 填提取结果的完整标识或目录名，输出路径相对于仓库根目录，也可用绝对路径。请选择尚不存在的目录，避开快照、封存产物和已安装资源。

```sh
vp run @loomix/extraction#datasets -- --extraction ID --output var/datasets
```

[独立导出](src/dataset-export.ts)与网站打包使用同一份多语言资料。导出目录包含各语言的 `dataset.json`、[英文指南](../resources/src/templates/README.md)、`datasets/schema.json` 和 `datasets.json`。索引用资料语言代码和相对路径定位文件，记录字节数与 SHA-256。归档时保留整个目录。此命令无需网站源码或资源绑定，不生成图片、视频和页面视图。

## 输入、缓存与产物

- **共享目录**　同机 worktree 共用 `LOOMIX_DATA_ROOT`。在 `clients/` 查只读快照，`cache/` 查工具、批次缓存和日志，`artifacts/` 查封存的提取环境、提取结果与资源包。产物路径见各阶段清单的 `outputs`，客户端路径相对于快照根目录。
- **当前 worktree**　网站读取 `resources/website/` 中的本地资源，临时调查文件放在 `var/scratch/`。

### 字段来源

- **候选和排除项**　查 `client-read-records.json`。追溯[随机池](../../GLOSSARY.md#随机池与奖励)时，在 `randomPools` 下按物品 ID 查 `pools[].entries`，再用池号查 `references`。生态刷新另按 `selectionId` 查 `ecology.mappings`，按 `ruleId` 查 `ecology.rules`。
- **最终字段**　在 `field-provenance.json` 中按 `entity.collection`、`entity.id` 和 `fieldPath` 定位。用 `ruleId` 找提取逻辑，沿 `sources` 查表号、行偏移、列或人工文件的指针与摘要。解析失败时用 `rawUint` 查原值。[字段来源结构](src/extraction/evidence/domain-schema.ts)

`confirmed` 表示字段可追溯，`absent` 表示来源明确缺省，`unresolved` 表示解析失败，后两者附 `reasonCode`。判断掉落权重能否用于计算概率等业务问题，查[游戏机制与业务依据](../../docs/game-mechanics.md#资源采集)。

### 视频与原图

- **生活指南视频**　用读取记录的 `lifeGuide.videos` 核对分页、设备和视频引用，用 `videos.json` 查路径、原片、帧率和帧数。客户端更新时逐条核对[原片清单](data/external/life-guide-videos.json)的引用与 `sourceSha256`，来源变化时先复核并更新原片和清单。转码与封面缓存见 `cache/videos/`。[视频打包](src/resource-package/videos.ts) · [共享数据契约](../../packages/schema/README.md#资料集图片与发布)
- **原图**　在提取结果的 `client-icons.json` 中按业务 ID 查 `image.object`，图鉴页签同时匹配 `groupId` 与 `id`。友邻图片在 `neighbor-images.json` 中按 `neighborId` 查对应槽位的 `object`。用该值匹配 `originals.json` 的 `object`，按 `file` 打开 PNG。

## 多语言资料

[多语言资料生成器](src/resource-package/datasets.ts)完成简中标签补译和各语言取词，按[共享数据契约](../../packages/schema/README.md#资料集图片与发布)校验并写出每种语言的 `dataset.json`。[网站视图生成器](../../apps/website/scripts/generate-resource-views.ts)只读这些文件，清单摘要取自文件原始字节。封包验收时再对照冻结来源和各语言投影。

客户端更新时，用「语言」「种星人默认头像」等文本核对 [TextMap 列映射](src/extraction/source/decode/textmap.ts)。语言范围以文本列为准。增删语言须同步[资料语言](../../packages/schema/src/common/identity.ts)、[界面语言](../../apps/website/src/features/localization/locales.ts)和 [Paraglide 配置](../../apps/website/project.inlang/settings.json)，更新网站资源格式并按[CI/CD 与部署](../../DEPLOYMENT.md#资源更新流程)切换。

- **获取提示**　按[显示行的来源 ID](src/extraction/source/catalog/acquisition-hints.ts)定位提示定义和文本键。跳过零占位，缺名保留 ID 并记录原因。重复显示行的身份或顺序冲突、引用未知、已有原文缺译时停止。更新客户端时[复核跨玩法引用的提示](src/verify/acquisition-hints.ts)。
- **缺译或冲突**　按语言、条目和字段回查简中原文及来源，对照[逐字段投影](src/resource-package/localization/project.ts)和[物品与商店取词](src/resource-package/localization/catalog.ts)核对文本键、短名与说明。遇到[生物内联描述](src/resource-package/localization/text.ts)名单变化时，先核实表内原文和 TextMap，再调整投影预期。
- **生活指南原文变化**　按分页和语言核对键鼠、触屏原文，依照[提取要求与规范](docs/extraction-requirements.md#客户端修正)移除或缩小[修正范围](src/extraction/source/life-guide/corrections.ts)。仍需修正时复核匹配片段、正文摘要与测试，再运行 `refresh`。

### 客户端固定文案

按界面语境在[固定文案映射](src/resource-package/localization/message-sources.ts)登记来源、预期简中原文和参数名。优先使用已确认的 TextKey。只有文本哈希时逐语言核对原文与使用场景。

`refresh` 自动同步 [messages/client](../../apps/website/messages/client/)，单独运行 `package` 会校验文案一致性。手动同步用 `vp run @loomix/extraction#messages -- --extraction ID`，传入提取结果 ID 或目录名。有差异时命令会报错并列出变更，核实后加 `--write` 写入。

遇到未知标记、参数不符或消息键冲突时，对照[投影与校验](src/resource-package/localization/messages.ts)复核语境，修正映射并重新生成。映射与生成文件一起提交。

### 玩法标签名称

从资源包 `validation.json` 的 `gameplayTagNames.coverage` 找到补译或缺名的语言和 ID，按 `resolutions` 中的[解析来源](src/extraction/source/gameplay-tags/names.ts)与字段来源回查 TextMap。标签或祖先缺名时按枚举和内部名更新[补译词典](src/resource-package/localization/tag-labels.ts)。客户端更新后复核同名冲突和枚举、内部名变化，译文补齐后删除补译。

## 故障恢复与清理

- **提取失败**　工具准备查 `cache/anime-studio/logs/`，提取查 `cache/failures/`，解码和原图批次分别查 `cache/decode/failures/` 与 `cache/originals/failures/`。下载失败时核对工具版本与摘要。修复后重跑可复用已复验的批次。
- **版本或格式不匹配**　用匹配当前提取器的快照重新运行 `refresh --install`。
- **升级与回滚**　先停止当前 worktree 的安装和发布，记下可用提交与资源包 ID。回滚时重新安装对应资源包，跨格式时同步恢复网站代码。切换后重启开发站。线上回滚见[CI/CD 与部署](../../DEPLOYMENT.md#资源更新流程)。
- **清理共享目录**　等相关任务结束，保留各 worktree 在用和回滚所需的资源包、提取结果、提取环境及快照。目录哈希冲突或身份不明时先核对清单，再移走占用目录并重试。
