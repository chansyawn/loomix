# 客户端资源提取

本工具从客户端快照提取资料、打包并安装网站资源。以下命令在仓库根目录执行。

## 首次配置

按[贡献指南](../../CONTRIBUTING.md#本地开发)安装依赖，在根目录 `.env` 中将 `LOOMIX_DATA_ROOT` 设为共享数据目录的绝对路径。首次准备工具需要网络、Git 和归档解压工具，支持平台见 [AnimeStudio 配置](src/client/anime-studio/config.ts)。

生活指南使用本地已授权的无声 MPEG-1 原片。按[原片清单](data/external/life-guide-videos.json)把每份原片放在 `LOOMIX_DATA_ROOT/media/life-guide/<sha256>.m1v`，其中 `sha256` 是原片的内容摘要。同一份原片只需存一次。打包含视频的资源需要 `ffmpeg`（启用 `libx264`）和 `ffprobe`。

在 Mac 上获取当前分支锁定的国服 PC 客户端，运行：

```sh
vp run @loomix/extraction#client -- download
```

下载使用[仓库锁定清单](client-release.json)，完成后打印只读快照的 ID 和目录。中断后重跑同一命令即可续传，已有快照可以离线使用。恢复已记录的历史版本时，用 `client download --lock PATH` 指定对应清单。历史文件能否重下取决于官方 CDN 的留存，建议保留用于发布的完整快照。

检查客户端更新时运行 `vp run --no-cache @loomix/extraction#client -- check`。命令刷新 `origin/master`，比较完整客户端清单，包括静默更新和各项摘要。成功时读取 JSON 中的 `changed`，有变化时 `output` 指向 `var/scratch/` 下的候选清单，可直接用于 `download --lock`。失败时查看错误，不使用之前留下的候选文件。检查不会修改仓库锁或安装新快照。

手动指定候选清单位置时，先生成清单，再下载候选客户端：

```sh
vp run @loomix/extraction#client -- resolve --output /tmp/loomix-client-release.json
vp run @loomix/extraction#client -- download --lock /tmp/loomix-client-release.json
```

将候选清单放到 `tools/extraction/client-release.json`，复核[提取配置](src/profile.ts)和外部资料，然后用 `refresh --snapshot <完整 ID>` 验收。通过后将清单和提取规则一起提交。

已有本地客户端时，可导入包含 `config.ini` 和客户端数据目录的文件夹：

```sh
vp run @loomix/extraction#client -- import --source /path/to/client
```

`init` 和 `refresh` 自动选择与仓库锁定清单版本匹配的快照，有多个匹配时加 `--snapshot <完整 ID>`。

## 提取、打包与本地安装

```sh
vp run @loomix/extraction#refresh -- --install
vp run --no-cache resources verify --local
```

`refresh --install` 生成已验收的资源包并安装到当前 worktree 的 `resources/website/`。配置和原图导出默认使用 4 个并发任务，可用 `--jobs` 调整，内存紧张时用 `--jobs 1` 串行导出。打包阶段最多同时转码 4 张 WebP 图片或 2 段 MP4 视频。

需要重新验收整条产物链并从客户端复核配置导出时，运行 `vp run @loomix/extraction#verify --resource-package <resource-package-id>`。共享目录中已有匹配版本配置的资源包及完整上游产物时，可运行 `vp run @loomix/extraction#install-resources --resource-package <resource-package-id>`。

分阶段运行的命令和参数见 `vp run @loomix/extraction#refresh -- --help`。引用阶段产物时可传完整 ID 或准确的目录名。

## 输入、缓存与产物

同机 worktree 共用 `LOOMIX_DATA_ROOT`。按[提取要求与规范](docs/extraction-requirements.md#外部资料)复核人工资料。单独更新[花卉配方](data/external/flower-breeding.json)、[星海地图点位](docs/business-investigation.md#星海)、[奇季公告时间](docs/business-investigation.md#奇季)或[补录物品](src/extraction/source/catalog/supplemental-admissions.json)时，沿用锁定快照运行 `refresh --install`，无需更新客户端锁。

| 位置                          | 用途                                 |
| ----------------------------- | ------------------------------------ |
| 共享根 `clients/`             | 按客户端版本和哈希前缀命名的只读快照 |
| 共享根 `cache/`               | 工具准备、昂贵批次恢复与失败诊断     |
| 共享根 `artifacts/`           | 封存的提取环境、提取结果与资源包     |
| worktree `resources/website/` | 当前网站读取的本地资源               |
| worktree `var/scratch/`       | 临时调查文件                         |

产物位置见阶段清单的 `outputs`。查候选和排除项用 `client-read-records.json`，查最终字段来源用 `field-provenance.json`。客户端源路径以快照根目录为准。

[FieldProvenance](src/extraction/evidence/domain-schema.ts) 按 `entity.collection`、`entity.id` 与 `fieldPath` 定位。用 `ruleId` 找提取逻辑，沿 `sources` 回查表号、行偏移、列或人工文件的指针与摘要。`confirmed` 表示能按规则追溯字段，`absent` 表示来源明确缺省，`unresolved` 表示未能解析，后两者附 `reasonCode`。这份内部报告供独立验收和多语言取词使用。核实掉落权重后，仍须按[业务依据](docs/business-investigation.md#资源采集)判断如何解释概率。

查[随机池](../../GLOSSARY.md#随机池)时，在客户端读取记录的 `randomPools` 中按物品 ID 搜索 `pools[].entries`，再用命中的池号查 `references`。生态刷新还需按 `selectionId` 查 `ecology.mappings`，再按 `ruleId` 回溯 `ecology.rules`。

关联目标或名称未解析时，可从字段来源中的 `rawUint` 回查客户端原值。判断证据是否充分见[提取要求与规范](docs/extraction-requirements.md)，具体准入及未决事项见[业务确认与调查](docs/business-investigation.md)。

**查生活指南视频**时，按 `client-read-records.json` 中的 `lifeGuide.videos` 核对分页、设备和视频引用。`videos.json` 记录客户端路径、原片文件及帧率和帧数。更换客户端时逐条比对[原片清单](data/external/life-guide-videos.json)的引用和客户端文件摘要 `sourceSha256`。来源变化时先复核与原片的对应关系，更新清单及原片后再提取。封存结果含原片与清单，可独立验收。

**查原图**时打开提取结果目录。客户端图标在 `client-icons.json` 中按业务 ID 查 `image.object`（图鉴页签需同时匹配 `groupId` 和 `id`）。友邻头像、房屋、图纸和日记在 `neighbor-images.json` 中按 `neighborId` 查槽位的 `object`。用该值匹配同目录 `originals.json` 的 `object`，按 `file` 打开 PNG。[图标索引结构](src/extraction/client-icons/model.ts) · [友邻原图索引结构](src/extraction/neighbor-images/model.ts)

打包时按原始视频哈希去重，在 `cache/videos/` 复用同一编码器、转码参数和封面策略下生成的 MP4 和封面帧。MP4 保留源分辨率和帧率，使用 H.264、yuv420p、faststart，封面取前 30 帧中的代表帧并转为 WebP。两个文件按各自的 SHA-256 写入网站资源包的 `assets/`。由原始视频定位播放文件和封面的方法见[共享数据契约](../../packages/schema/README.md#资料集图片与发布)。

## 多语言资料

语言范围以锁定快照的 TextMap 文本列为准，不从语音包推断。客户端更新时用「语言」和「种星人默认头像」等多条文本交叉核对[列映射](src/extraction/source/decode/textmap.ts)，同步[资料语言](../../packages/schema/src/common/identity.ts)、[界面语言](../../apps/website/src/features/localization/locales.ts)与 [Paraglide 语言配置](../../apps/website/project.inlang/settings.json)。语言清单变化会影响资源清单和详情分片索引，需更新网站资源格式并按[资源更新流程](../../DEPLOYMENT.md#资源更新流程)切换。

提取结果封存简中原文和字段来源，打包时从同一份客户端数据生成其他语言的资料。遇到缺译、译文冲突或原文变化时，先按报错中的语言、条目与字段定位来源，再对照[逐字段投影](src/resource-package/localization/project.ts)和[物品与商店取词](src/resource-package/localization/catalog.ts)核对文本键与配置。专名要区分短名和说明。

提取提示[生活指南原文修正](src/extraction/source/life-guide/corrections.ts)需要复核时，按语言和分页核对客户端原文及键鼠、触屏说明。移除已修复语言的摘要，全部修复时删除对应规则和过期测试。仍需修正时，核对新原文后更新匹配片段、正文摘要和测试，再运行 `refresh`。

只有能核对生物表内联原文且没有匹配文本来源的描述，才允许在其他语言留空。客户端更新时若名单变化，核对字段来源和 TextMap 后更新[投影预期](src/resource-package/localization/project.ts)。已有文本来源但个别语言缺译时，按缺译排查。

### 客户端固定文案

在[固定文案映射](src/resource-package/localization/message-sources.ts)中按界面语境登记来源、预期简中原文和参数名。优先使用已确认的 TextKey。只有文本哈希时，逐语言核对原文与使用场景。图鉴条目和玩法标签仍按各自的配置提取。

`refresh` 从本次提取结果同步 [messages/client](../../apps/website/messages/client/)，再计算资源包标识。单独执行 `package` 会检查已提交的译文是否与提取结果一致。需要单独同步时，先检查差异，确认后再写入。

```sh
vp run @loomix/extraction#messages -- --extraction <提取结果ID或目录名>
vp run @loomix/extraction#messages -- --extraction <提取结果ID或目录名> --write
```

[投影与校验](src/resource-package/localization/messages.ts)按编号映射具名占位符，译文可以调整参数顺序。遇到未知标记、参数不符或消息键冲突时，复核上下文后修改映射并重新生成。映射与生成的消息文件一起提交。

## 玩法标签名称

从资源包 `validation.json` 的 `gameplayTagNames.coverage` 找到补译或缺名的语言和 ID，按 `resolutions` 中的[解析来源](src/extraction/source/gameplay-tags/names.ts)与提取结果的 `field-provenance.json` 回查 TextMap。

标签或其祖先缺名时，先核对客户端文本，再按枚举和内部名更新[站点补译词典](src/resource-package/localization/tag-labels.ts)。补译只填补缺失的显示名。客户端更新时复核枚举推导、同名冲突与内部名变化，客户端补齐全部译文后删除对应补译。

## 故障恢复与清理

- **提取失败**时按阶段查看共享根下的日志。工具准备查 `cache/anime-studio/logs/`，提取查 `cache/failures/`，解码与原图批次查 `cache/decode/failures/` 和 `cache/originals/failures/`。修复后直接重跑，可复用通过复验的批次。下载失效时核对固定的工具版本与摘要。
- **资源包与当前版本配置不匹配，或产物格式不兼容**时，用匹配当前提取器的快照重新运行 `refresh`，验收并安装新资源包。
- **升级前**停止当前 worktree 的安装和发布。安装先验证 `resources/website/releases/<资源包 ID>/`，再原子切换 `active.json`。重启开发站以读取新绑定。记下可用提交和资源包 ID，保留资源包、提取结果、提取环境及客户端快照。回滚时重新安装所需版本，跨格式时同步恢复网站代码。线上回滚见[CI/CD 与部署](../../DEPLOYMENT.md#资源更新流程)。
- **清理共享目录**前，等使用该目录的任务结束，保留各 worktree 在用及回滚所需的完整产物链。目录哈希冲突或身份不明时先核对清单，移走占用目录再重试。
