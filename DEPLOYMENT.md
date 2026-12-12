# CI/CD 与部署

网站部署到 Cloudflare Worker `loomix-website`。正式站与 PR 预览共用 R2 上按版本发布的数据和图片。

## PR 检查与预览

[预览工作流](.github/workflows/preview-website.yml)使用部署凭证为同仓库分支的 PR 部署通过验证的构建，并在 PR 评论中更新 `https://pr-<编号>.preview.loomix.fun`。地址公开可访问，同一 PR 更新后继续使用。验收时打开图鉴详情，确认资料和图片都能加载。

关闭或合并 PR 后自动回收预览。回收失败时在 Actions 中重跑[预览清理工作流](.github/workflows/preview-cleanup.yml)。

## 正式发布

合并到 `master` 后，[Deploy website](.github/workflows/deploy-website.yml) 自动验证并部署到 `https://loomix.fun`。手动重新部署可在 GitHub **Actions → Deploy website → Run workflow** 触发。

正式工作流先把本次构建的 `assets/` 和 `SHA256SUMS` 存入 GitHub Actions，归档名为 `production-assets-<run>-<attempt>`，保留 90 天。随后读取线上 `/production-assets.json`，将旧页面仍可能请求的哈希文件合入本次部署。文件最后一次随当前页面发布的版本被替换时开始计时，至少保留 7 天，到期后在下一次部署清除。首次上线从第一份清单开始覆盖。

历史归档失效时从当前正式站取回文件，核对清单中的 SHA-256；恢复或校验失败会中止部署。需要兼容旧标签页的回滚，请在 `master` 回退代码后走同一工作流重新发布。直接切换历史 Worker 或本地部署会绕过分包合并。验收时在发布前打开一个标签页，发布后首次进入尚未加载的路由，确认原分包 URL 仍返回 JavaScript。

本地发布前先登录 Wrangler，或在根目录 `.env` 设置 `CLOUDFLARE_ACCOUNT_ID` 和 `CLOUDFLARE_API_TOKEN`。CI 从 GitHub Secrets 读取这两个变量。本地发布命令在仓库根目录运行。

```sh
vp install --frozen-lockfile
vp run website#release
```

仅验证时运行 `vp run website#verify`，检查构建产物、核对本地资源绑定并执行部署 dry-run。正式与预览部署前用完成标记和清单核对绑定摘要。预览上线后以实际预览来源抽查资料、搜索索引和图片的 HTTP 与 CORS。全量复核见[网站资源管理](tools/resources/README.md#校验与发布)。各任务见[网站任务配置](apps/website/vite.config.ts)。

## 浏览器错误监控

正式站浏览器将异常与性能数据发往同源 `POST /monitoring`，Worker 转发至 Sentry 的 `chansyawn/loomix-website`。在 Issues 和 Explore 中用 `release` 核对网站提交，用 `resource_release` 核对资源版本。Worker 自身的异常仍在 Cloudflare Observability 查看。

在 GitHub Actions 仓库变量中设置正式项目的公开 `SENTRY_DSN`，在仓库 Secrets 中设置用于上传源码映射的 `SENTRY_AUTH_TOKEN`（组织 `org:ci` 权限）。正式构建检测到 DSN 后启用监控，使用当前检出的 Git 提交 SHA 作为 release。凭证缺失或上传失败会中止发布。要停用监控，移除 DSN 并重新构建部署；恢复 DSN 后再次发布即可启用。

在 GitHub Actions 仓库变量 `SENTRY_PREVIEW_DSN` 中填写 `chansyawn/loomix-website-validation` 的公开 DSN。每个同仓库 PR 的预览会自动上报到这个项目。在 Issues 中按 `environment:validation pr_number:123` 查找对应 PR 的错误，用 `release` 区分同一 PR 的不同构建。

预览构建只读取公开 DSN。发布步骤核对产物身份后，使用已有的 `SENTRY_AUTH_TOKEN` 上传该产物的客户端源码映射，成功后才部署。源码映射保存在工作流产物的 `dist/preview-source-maps/`，公开静态目录是 `dist/client/`。fork PR 运行常规检查，日常本地开发无需配置 Sentry。

性能验收时打开图鉴、站内进入详情，再打开顶栏搜索。在预览项目的 Explore 中按 `pr_number` 查找首屏、导航和 `resource.load` spans。用 `resource.kind` 按派生文档路径、详情类别或搜索索引分组，展开单条 span 对照各阶段耗时。Web Vitals 在支持的浏览器上采集，验收 INP 时交互后切走标签页。正式站采样率起步为 10%，预览为 100%。发布后按组织 span 用量和关键路由样本数调整采样率。需要回滚性能采集时回退对应代码并重新部署，沿用原有 DSN 保持异常上报。

## 资源更新流程

多语言版本须先发布一套包含简中、繁中、英文和日文视图、完整数据集与搜索索引的资源，再切换网站绑定。四种语言绑定同一客户端快照，共用内容哈希图片。预览会检查无前缀协商、各语言首页及动态应用清单，并抽查各语言的索引、列表和可用详情。应用清单应返回 `application/manifest+json`，`lang`、`name`、`short_name` 和 `start_url` 均须与当前语言对应。

网站构建要求资源绑定与当前格式一致。格式升级时先发布新资源并更新绑定，再提交配套的网站改动。

1. 切换资源格式前，记下当前生产提交及正式站 `/resource-binding.json` 中的地址，留作回滚。旧构建的地址记录在 `/resource-version.json`。
2. 按[客户端资源提取](tools/extraction/README.md#提取打包与本地安装)安装本地资源，再按[网站资源管理](tools/resources/README.md#校验与发布)发布。新资源通过公网复核后，发布命令会更新 [resource-address.json](apps/website/resource-address.json)。若返回 `resourceAddressUpdated: false`，现有绑定已适用。
3. 将发布命令写入的地址、清单摘要、资源包格式版本、语言、游戏版本和各语言的万象收藏分片起始 ID（`omnidexShardStarts`）随配套网站改动一同提交 PR。移除仍指向旧版本的 `VITE_RESOURCE_BASE_URL` 覆盖。在预览中验收列表页签、详情直达与数据图片，并从顶栏搜索进入一条详情。部署前会从已发布清单重新推导分片索引并核对构建绑定。

回滚时一并恢复记录的网站代码和资源地址，部署后复核旧数据与图片。回收旧资源前核对在用版本和宽限期，见[网站资源管理](tools/resources/README.md#版本维护与清理)。

## 资源域名与 CORS

- Worker 的正式域名、预览域名和日志配置见 [wrangler.jsonc](apps/website/wrangler.jsonc)。
- R2 桶 `loomix-assets` 使用 Standard 存储，通过 `assets.loomix.fun` 公开资源，最低 TLS 1.3，关闭 `r2.dev` 公网访问。桶的 CORS 允许 `https://loomix.fun` 和 `https://*.preview.loomix.fun` 发起 `GET`、`HEAD` 请求。
- 在 `loomix.fun` 区域的 **Rules → Transform Rules → Modify Response Header** 配置 `Loomix public resource timing`。对 `assets.loomix.fun` 下 `/releases/` 的 `.json` 与 `/images/` 的 `.webp` 的 `GET`、`HEAD` 响应设置 `Timing-Allow-Origin: *`，供正式站和 PR 预览取得跨域资源网络时序。用带有网站 `Origin` 的 GET 抽查该响应头及原有 CORS 头。

### 资源边缘缓存

在 Cloudflare 的 `loomix.fun` 区域维护资源域名的两条规则，保存后直接生效。

- **`Loomix versioned JSON`** 在 **Caching → Cache Rules** 中设为 **Eligible for cache**。Edge TTL 遵循源站 `Cache-Control`，缺少该头时绕过缓存。Browser TTL 遵循源站，保留默认缓存键以区分 CORS 来源。每次发布使用新路径，发布校验所用的 `_complete.json` 保持 `no-store`。
- **`共享 WebP 图片的 404 不缓存`** 在响应缓存规则中匹配 `assets.loomix.fun/images/*.webp` 的 `404`，设置 `Cache-Control: no-store`，以便缺失图片补发后立即可用。成功响应沿用对象的不可变缓存头。

JSON 规则表达式如下。

```text
(http.host eq "assets.loomix.fun"
 and starts_with(http.request.uri.path, "/releases/")
 and ends_with(http.request.uri.path, ".json")
 and not ends_with(http.request.uri.path, "/_complete.json"))
```

修改后，分别带正式站和活跃预览的 `Origin` 连续 GET 同一版本的 `zh-CN/omnidex/index.json`，确认出现 `CF-Cache-Status: HIT` 且 CORS 响应头匹配。从清单中选取一份 `zh-CN/omnidex/details/<分片起始 ID>.json` 抽查，再检查缺失 WebP 的 `404`，运行 `vp run resources verify` 校验发布标记和资源。

排查用量时，Workers 看每日请求与 `exceededCpuTime`，R2 分开看用户回源相关的 `GetObject` 和发布校验使用的 `HeadObject`。
