# 网站资源管理

在仓库根目录运行 `vp run resources --help` 查看参数。脚本需要解析 JSON 时，直接调用 `node apps/website/scripts/resources-cli.ts <子命令>`，从 stdout 读取结果，进度和诊断在 stderr。

## 配置凭证

操作 R2 桶需要在当前工作区根目录 `.env` 中填写 `CLOUDFLARE_ACCOUNT_ID`、`R2_ASSETS_ACCESS_KEY_ID` 和 `R2_ASSETS_SECRET_ACCESS_KEY`。离线预演无需凭证。配置文件的读取规则见[贡献指南](../../CONTRIBUTING.md#环境配置)。

## 校验与发布

| 任务                           | 命令                                           |
| ------------------------------ | ---------------------------------------------- |
| 校验已安装资源的文件与网站契约 | `vp run resources verify --local`              |
| 校验生产配置指向的版本         | `vp run resources verify`                      |
| 复核指定的线上版本             | `vp run resources verify --url <资源版本地址>` |
| 离线预演发布                   | `vp run resources publish --dry-run`           |
| 发布并更新网站资源地址         | `vp run resources publish`                     |

`publish` 校验当前 worktree 安装的活动资源包，再与 [resource-address.json](../../apps/website/resource-address.json) 中的清单摘要比较。摘要一致时核对公网完成标记和清单，通过后返回 `skipped: true`。摘要变化时上传到 `loomix-assets`，通过公网全量验收后原子更新绑定，再按[CI/CD 与部署](../../DEPLOYMENT.md#资源更新流程)在 PR 中切换网站版本。

本地校验和发布预演按[共享数据契约](../../packages/schema/README.md#资料集图片与发布)核对各语言的资料集、索引、页面文档、图片与视频，并执行[网站应用](../../apps/website/README.md#发布契约检查)的发布契约检查。

本地安装和 `verify --local` 允许保留明确标记为缺片的指南分页。`publish` 和 `upload`（含预演）会在占号前检查全部视频。缺片时按[生活指南视频](../extraction/README.md#生活指南视频)补齐并重新打包。

发布器将资料包内的 JSON 逐文件 gzip 压缩上传，WebP、MP4 和发布标记保持原样。上传进度和存储端库存按实际存储字节统计。资源清单记录原始 JSON 的字节数和摘要，直接读取存储对象时应先按 `Content-Encoding` 解压。

公网全量验收按清单检查解压后的文件摘要、字节数和 CORS，复核资料与图片库存的引用关系，并抽查代表图片。各版本在资源域名下共用 `/images/<sha256>.webp` 和 `/videos/<sha256>.mp4`。验收逐个核对 MP4 的摘要、`video/mp4`、缓存头与字节范围请求的 `206` 状态、`Content-Range` 和响应内容。

仅上传或要指定输入目录、目标桶时，用 `vp run resources upload --content <目录> --bucket <桶>`。相对目录以仓库根目录为准。`upload` 不运行网站专属检查，也不更新网站地址。`--dry-run` 离线校验并返回候选 ID；正式执行 `publish` 时才比较远程内容并决定是否占号。

## 失败处理

- **本地资源格式不匹配**时，重新生成并安装资源包，见[客户端资源提取](../extraction/README.md#提取打包与本地安装)。
- **上传中断**时，根据 stderr 的阶段耗时、重试次数和失败对象排查。文档上传频繁超时时，可用 `vp run resources publish --jobs 8` 降低并发。`upload` 支持相同参数。`--jobs` 只控制文档上传，媒体校验和公网验收独立限流。修正网络或权限问题后重跑，保留已分配的占号标记。若报共享媒体校验失败，先核实对象的来源、字节和元数据，再修复原哈希地址的对象。
- **上传成功但地址未更新**时，用报错中的 URL 运行 `verify --url`，确认输出中 `binding.manifestSha256` 与报错给出的摘要相同，再将完整 `binding` 写入配置并随 PR 提交。首次建立绑定时，先上传资源，再以 `upload` 返回的摘要按此流程验收。
- **发布锁被占用**时，查看 `var/scratch/resources-publish.lock` 中的 PID。确认进程已退出后，再删除遗留锁及该次发布的临时文件。当前 worktree 的安装、发布与手工编辑地址应错开。

## 版本维护与清理

用 `vp run resources list` 查看版本及完成时间。`gc` 默认预演清理最后修改距今至少 7 天的未完成上传及无引用的图片和视频。删除已完成版本须显式传 `--release`，多个版本可重复传参。`list` 和 `gc` 均可用 `--bucket` 指定桶。

1. 从正式站与活跃预览的 `/resource-binding.json` 核对实际引用，旧构建使用 `/resource-version.json`。也要核对待部署和准备回滚的构建。版本退出使用后建议保留 30 天，让已打开的页面仍能加载图片和视频。这段宽限期由维护者核对，`--release` 可直接指定版本。
2. 在同一维护窗口暂停目标桶的发布、上传和相关部署、回滚，等在途任务结束。回收按保留版本的完成标记核对公开清单和图片库存。`shared-media-v1` 同时核对视频清单，历史 `shared-images-v1` 只引用图片。有保留版本缺少这些文件或校验失败时，先查明原因。历史版本退出使用且过宽限期后，可在清理计划中指定该版本。
3. 预演后核对版本、对象和字节数，再以相同参数加上返回的 `--apply <plan-id>` 执行。计划变化或删除中断时重新预演，以执行命令的退出码确认完成。

```sh
vp run resources gc --release <release-id>
vp run resources gc --release <release-id> --apply <plan-id>
```

请勿为 `images/` 和 `videos/` 配置按对象年龄删除的生命周期规则。回收释放的是源站空间，已缓存的响应可能持续到过期。
