# CI/CD 与部署

网站部署到 Cloudflare Worker `loomix-website`。正式站与 PR 预览共用 R2 上按版本发布的数据和图片。

## PR 检查与预览

[预览工作流](.github/workflows/preview-website.yml)使用部署凭证为同仓库分支的 PR 部署通过验证的构建，并在 PR 评论中更新 `https://pr-<编号>.preview.loomix.fun`。地址公开可访问，同一 PR 更新后继续使用。验收时打开图鉴详情，确认资料和图片都能加载。

关闭或合并 PR 后自动回收预览。回收失败时在 Actions 中重跑[预览清理工作流](.github/workflows/preview-cleanup.yml)。

### R2 分包预览

新发布器合入默认分支后，用仓库变量 `R2_WEB_PREVIEW` 选择一个 PR 编号做首次验收。设为 `true` 后所有同仓 PR 启用；清空变量并重新构建即可恢复同源预览。正式站仍使用同源静态文件。

1. 在 GitHub 创建 `web-preview-publisher` environment，部署分支限定为 `master`。配置 `R2_PARENT_API_TOKEN` 和对应的 `R2_PARENT_ACCESS_KEY_ID`，将父令牌的对象读写权限限定到 `loomix-assets`。父令牌只存于此 environment。发布器还需现有的 `CLOUDFLARE_ACCOUNT_ID`、`CLOUDFLARE_API_TOKEN` 和 `SENTRY_AUTH_TOKEN`。分别核对预览 Worker 及 Sentry 权限，避免授予额外 R2 权限。
2. [可信发布器](.github/workflows/publish-web-preview.yml)由默认分支运行，校验成功构建的 PR、提交、run/attempt 和 artifact 摘要，从构建身份推导 `web/preview/pr-<编号>/<构建 SHA>-<run>-<attempt>/`，向 Cloudflare 签发仅限该前缀、有效期 30 分钟的临时凭据。上传器采用条件写入，核对字节摘要、MIME 和缓存头，最后写入 `_complete.json`。失败可重跑发布工作流，复用原产物并重新签发；归档过期时重新构建。
3. 在 `assets.loomix.fun` 为 `/web/preview/` 的成功文件遵循源站不可变缓存，缺失文件 `404` 不缓存，`_complete.json` 保持 `no-store`。从正式站及两个 PR 来源检查 GET、HEAD、`Access-Control-Allow-Origin`。仅在试验构建前缀验证 PUT/HEAD，并用预留的空探针键确认临时凭据向相邻构建、正式站与业务资源前缀写入被拒绝。
4. 在试验 PR 验证 `Preview website` 成功与失败状态均落在 GitHub 实际评估的合并提交上，然后再全量开启。保留 A 版标签页，将同一 PR 更新至 B 版，首次打开搜索和图鉴详情；再将该 PR 恢复到 A 的代码，检查 B 页仍能加载 B 的文件。核实实际响应来自各自构建目录，并核对页面交互、字体及 Sentry release。

## 正式发布

合并到 `master` 后，[Deploy website](.github/workflows/deploy-website.yml) 自动验证并部署到 `https://loomix.fun`。手动重新部署可在 GitHub **Actions → Deploy website → Run workflow** 触发。

正式工作流在部署前把本次 `dist/client/assets/` 的精确字节和 SHA-256 清单保存为 `production-assets-<提交>-<run>-<attempt>`，保留 90 天。首次生产 CDN 切换前，从实际部署成功的 run 下载该归档，解压后用 `sha256sum -c SHA256SUMS` 核验。提前续存将跨过保留期限的兼容版本。

本地发布前先登录 Wrangler，或在根目录 `.env` 设置 `CLOUDFLARE_ACCOUNT_ID` 和 `CLOUDFLARE_API_TOKEN`。CI 从 GitHub Secrets 读取这两个变量。本地发布命令在仓库根目录运行。

```sh
vp install --frozen-lockfile
vp run website#release
```

仅验证时运行 `vp run website#verify`。它需要访问已发布的 HTTPS 资源，检查构建产物并执行部署 dry-run。`website#deploy` 直接部署已有产物。各任务见[网站任务配置](apps/website/vite.config.ts)。

## 浏览器错误监控

正式站浏览器将异常发往同源 `POST /monitoring`，Worker 转发至 Sentry 的 `chansyawn/loomix-website`。在 Issues 中用 `release` 核对网站提交，用 `resource_release` 核对游戏资源版本。Worker 自身的异常仍在 Cloudflare Observability 查看。

在 GitHub Actions 仓库变量中设置正式项目的公开 `SENTRY_DSN`，在仓库 Secrets 中设置用于上传源码映射的 `SENTRY_AUTH_TOKEN`（组织 `org:ci` 权限）。正式构建检测到 DSN 后启用监控，使用当前检出的 Git 提交 SHA 作为 release。凭证缺失或上传失败会中止发布。要停用监控，移除 DSN 并重新构建部署；恢复 DSN 后再次发布即可启用。

在 GitHub Actions 仓库变量 `SENTRY_PREVIEW_DSN` 中填写 `chansyawn/loomix-website-validation` 的公开 DSN。每个同仓库 PR 的预览会自动上报到这个项目。在 Issues 中按 `environment:validation pr_number:123` 查找对应 PR 的错误，用 `release` 区分同一 PR 的不同构建。

预览构建只读取公开 DSN。发布步骤核对产物身份后，使用已有的 `SENTRY_AUTH_TOKEN` 上传该产物的客户端源码映射，成功后才部署。源码映射保存在工作流产物的 `dist/preview-source-maps/`，公开静态目录是 `dist/client/`。fork PR 运行常规检查，日常本地开发无需配置 Sentry。

## 资源更新流程

1. 切换资源格式前，记下当前生产提交及正式站 `/resource-version.json` 中的地址，留作回滚。
2. 按[客户端资源提取](tools/extraction/README.md#提取打包与本地安装)安装本地资源，再按[网站资源管理](tools/resources/README.md#校验与发布)发布。若返回 `skipped: true`，资源更新到此完成。新资源发布并通过公网复核后，发布命令会更新 [resource-address.json](apps/website/resource-address.json)。
3. 将地址文件与配套的契约、网站改动一同提交 PR。移除仍指向旧版本的 `VITE_RESOURCE_BASE_URL` 覆盖，在预览中验收数据与图片，并从顶栏搜索进入一条详情，确认同版本搜索索引可用后合并。

回滚时一并恢复记录的网站代码和资源地址，部署后复核旧数据与图片。回收旧资源前核对在用版本和宽限期，见[网站资源管理](tools/resources/README.md#版本维护与清理)。

## 资源域名与 CORS

- Worker 的正式域名、预览域名和日志配置见 [wrangler.jsonc](apps/website/wrangler.jsonc)。
- R2 桶 `loomix-assets` 使用 Standard 存储，通过 `assets.loomix.fun` 公开资源，最低 TLS 1.3，关闭 `r2.dev` 公网访问。桶的 CORS 允许 `https://loomix.fun` 和 `https://*.preview.loomix.fun` 发起 `GET`、`HEAD` 请求。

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

修改后，分别带正式站和活跃预览的 `Origin` 连续 GET 同一版本的 `zh-CN/catalog.json`，确认出现 `CF-Cache-Status: HIT` 且 CORS 响应头匹配。抽查缺失 WebP 的 `404` 带 `no-store`，再运行 `vp run resources verify` 校验发布标记和资源。

排查用量时，Workers 看每日请求与 `exceededCpuTime`，R2 分开看用户回源相关的 `GetObject` 和发布校验使用的 `HeadObject`。
