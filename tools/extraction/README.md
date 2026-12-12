# 客户端资源提取

本工具从客户端快照提取资料、打包并安装网站资源。以下命令在仓库根目录执行。

## 首次配置

按[根 README](../../README.md#本地开发)安装依赖，在根目录 `.env` 中将 `LOOMIX_DATA_ROOT` 设为共享数据目录的绝对路径。首次准备工具需要网络、Git 和归档解压工具，支持平台见 [AnimeStudio 配置](src/client/anime-studio/config.ts)。

在 Mac 上获取当前分支锁定的国服 PC 客户端，运行：

```sh
vp run @loomix/extraction#client -- download
```

下载使用[仓库锁定清单](client-release.json)，完成后打印只读快照的 ID 和目录。中断后重跑同一命令即可续传，已有快照可以离线使用。恢复已记录的历史版本时，用 `client download --lock PATH` 指定对应清单。历史文件能否重下取决于官方 CDN 的留存，建议保留用于发布的完整快照。

主动换版时，先生成候选清单，再下载候选客户端：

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

`refresh --install` 生成已验收的资源包并安装到当前 worktree 的 `resources/website/`。配置和原图导出默认使用 4 个并发任务，可用 `--jobs` 调整，内存紧张时用 `--jobs 1` 串行导出。打包阶段的 WebP 转码最多同时处理 4 张图片。

需要重新验收整条产物链并从客户端复核配置导出时，运行 `vp run @loomix/extraction#verify --resource-package <resource-package-id>`。共享目录中已有匹配版本配置的资源包及完整上游产物时，可运行 `vp run @loomix/extraction#install-resources --resource-package <resource-package-id>`。

分阶段运行的命令和参数见 `vp run @loomix/extraction#refresh -- --help`。引用阶段产物时可传完整 ID 或准确的目录名。

## 输入、缓存与产物

同机 worktree 共用 `LOOMIX_DATA_ROOT`。换版时按[提取要求与规范](docs/extraction-requirements.md#外部资料)复核[外部资料](data/external/)的来源、适用版本与引用，再提取、验收和安装。

| 位置                          | 用途                                 |
| ----------------------------- | ------------------------------------ |
| 共享根 `clients/`             | 按客户端版本和哈希前缀命名的只读快照 |
| 共享根 `cache/`               | 工具准备、昂贵批次恢复与失败诊断     |
| 共享根 `artifacts/`           | 封存的提取环境、提取结果与资源包     |
| worktree `resources/website/` | 当前网站读取的本地资源               |
| worktree `var/scratch/`       | 临时调查文件                         |

产物位置见阶段清单的 `outputs`。查候选和排除项用 `client-read-records.json`，查最终字段依据用 `field-evidence.json`。客户端源路径以快照根目录为准。

核对友邻服饰的玩家同款、引用物品的描述或菜肴厨具时，表来源中的 `rawUint` 是 `fields` 所指单列的客户端原值。即使目标物品、中文描述或厨具名称未能解析，也可以用这个编号回查配置。

**查原图**时打开提取结果目录。客户端图标在 `client-icons.json` 中按业务 ID 查 `image.object`（图鉴页签需同时匹配 `groupId` 和 `id`）。友邻头像、房屋、图纸和日记在 `neighbor-images.json` 中按 `neighborId` 查槽位的 `object`。用该值匹配同目录 `originals.json` 的 `object`，按 `file` 打开 PNG。[图标索引结构](src/extraction/client-icons/model.ts) · [友邻原图索引结构](src/extraction/neighbor-images/model.ts)

旧提取结果缺少索引时，运行 `vp run @loomix/extraction#init`，再用 `vp run @loomix/extraction#extract --environment <环境ID>` 重新提取。只查原图无需打包或安装。

## 多语言资料

提取结果封存简中原文和字段依据。打包时依据同一份客户端数据生成繁中、英文和日文资料。对照[逐字段投影](src/resource-package/localization/project.ts)与[物品和商店取词](src/resource-package/localization/catalog.ts)核对文本键、配置行和列。图鉴页签取表 36 的 `subgroupId`，补录物品不推断页签。花色取物品表字段 9 解析出的颜色标签。友邻星系取表 643 的星球记录。小栖地摆放规则取表 297 字段 3，任务提示使用各自的文本键。

缺少必需译文、同一字段出现冲突译文或配置与预期原文不符时，按报错中的语言、条目及字段复核来源。万礼馆等专名要核对短名与说明的对应关系。没有独立译文来源的已确认生物内联描述在其他语言留空，条目 ID 记在资源包 `validation.json` 的 `translations[].missingCreatureDescriptions` 中。换版后若补齐客户端文本，复核并移除相应例外。

### 客户端固定文案

[固定文案映射](src/resource-package/localization/message-sources.ts)按界面语境记录网站消息键、客户端 TextKey 或文本哈希、预期简中原文和可选的参数名。优先使用已确认的 TextKey。只知道哈希时，要核对四语原文与使用场景。图鉴条目和玩法标签仍按各自的配置提取。

`refresh` 从本次提取结果同步四语文件到 [messages/client](../../apps/website/messages/client/)，再计算资源包标识。单独执行 `package` 会检查已提交的译文是否与提取结果一致。可单独检查，确认差异后加 `--write` 写入。

```sh
vp run @loomix/extraction#messages -- --extraction <提取结果ID或目录名>
vp run @loomix/extraction#messages -- --extraction <提取结果ID或目录名> --write
```

[投影与校验](src/resource-package/localization/messages.ts)按编号把 `[#0]` 等参数映射为具名占位符，允许译文调整参数顺序。缺译、未知标记、参数不符、简中原文变化或与网站手写键重名时停止。先复核客户端来源和上下文，再修改映射并重新生成。把映射与四语文件一起提交。

## 玩法标签名称

查资源包的 `validation.json` 中的 `gameplayTagNames`。`resolutions` 记录每个标签的枚举、客户端文本键与解析来源，`coverage` 按语言列出站点补译和仍缺名的 ID。对照提取结果的 `field-evidence.json` 可以定位到对应的 TextMap 行。客户端直接引用、去除多余空格的键和按枚举解析的键均由[标签名称解析](src/extraction/source/gameplay-tags/names.ts)处理。

换版时复核新出现的枚举推导和冲突项，尤其注意同一枚举对应不同用途的情况。图鉴物品直接引用的标签及其祖先缺名时，先核对客户端文本，再在[站点补译词典](src/resource-package/localization/tag-labels.ts)中按枚举和内部名补齐四语。词典只影响网站资源中的显示名。客户端某种语言已有文案时优先使用该文案，四语齐备后可删除对应补译。枚举失效、重名或内部名变更时，先核对新快照中的标签含义再更新词典。

## 故障恢复与清理

- **提取失败**时按阶段查看共享根下的日志。工具准备查 `cache/anime-studio/logs/`，提取查 `cache/failures/`，解码与原图批次查 `cache/decode/failures/` 和 `cache/originals/failures/`。修复后直接重跑，可复用通过复验的批次。下载失效时核对固定的工具版本与摘要。
- **资源包与当前版本配置不匹配，或产物格式不兼容**时，用匹配当前提取器的快照重新运行 `refresh`，验收并安装新资源包。
- **升级前**停止当前 worktree 的安装和发布。安装先验证 `resources/website/releases/<资源包 ID>/`，再原子切换 `active.json`。重启开发站以读取新绑定。记下可用提交和资源包 ID，保留资源包、提取结果、提取环境及客户端快照。回滚时重新安装所需版本，跨格式时同步恢复网站代码。线上回滚见[CI/CD 与部署](../../DEPLOYMENT.md#资源更新流程)。
- **清理共享目录**前，等使用该目录的任务结束，保留各 worktree 在用及回滚所需的完整产物链。目录哈希冲突或身份不明时先核对清单，移走占用目录再重试。
