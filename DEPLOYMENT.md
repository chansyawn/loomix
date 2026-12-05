# CI/CD 与部署

网站部署到 Cloudflare Worker `loomix-website`。正式站与 PR 预览共用 R2 上按版本发布的数据和图片。

## PR 检查与预览

[预览工作流](.github/workflows/preview-website.yml)使用部署凭证为同仓库分支的 PR 部署通过验证的构建，并在 PR 评论中更新 `https://pr-<编号>.preview.loomix.fun`。地址公开可访问，同一 PR 更新后继续使用。验收时打开图鉴详情，确认资料和图片都能加载。

关闭或合并 PR 后自动回收预览。回收失败时在 Actions 中重跑[预览清理工作流](.github/workflows/preview-cleanup.yml)。

## 正式发布

合并到 `master` 后，[Deploy website](.github/workflows/deploy-website.yml) 自动验证并部署到 `https://loomix.fun`。手动重新部署可在 GitHub **Actions → Deploy website → Run workflow** 触发。

本地发布前先登录 Wrangler，或在根目录 `.env` 设置 `CLOUDFLARE_ACCOUNT_ID` 和 `CLOUDFLARE_API_TOKEN`。CI 从 GitHub Secrets 读取这两个变量。本地发布命令在仓库根目录运行。

```sh
vp install --frozen-lockfile
vp run website#release
```

仅验证时运行 `vp run website#verify`。它需要访问已发布的 HTTPS 资源，检查构建产物并执行部署 dry-run。`website#deploy` 直接部署已有产物。各任务见[网站任务配置](apps/website/vite.config.ts)。

## 浏览器错误监控

正式站浏览器将异常发往同源 `POST /monitoring`，Worker 转发至 Sentry 的 `chansyawn/loomix-website`。在 Issues 中用 `release` 核对网站提交，用 `resource_release` 核对游戏资源版本。Worker 自身的异常仍在 Cloudflare Observability 查看。

在 GitHub Actions 仓库变量中设置正式项目的公开 `SENTRY_DSN`、`SENTRY_ENABLED=true`，在同名仓库的 Secrets 中设置 `SENTRY_AUTH_TOKEN`（Sentry 组织 `org:ci` 权限）。正式工作流为构建提供组织、项目和提交 SHA，上传客户端源码映射后部署同一份产物。上传失败时检查凭证后重跑工作流。应急停用时将 `SENTRY_ENABLED` 设为 `false`，重新构建并部署；已打开的旧页面在刷新前仍可能请求该路径。

普通 PR 预览关闭监控。需要端到端验收时，在受信环境为已审查的提交运行 `vp run --no-cache website#verify`。设置 `SENTRY_ENABLED=true`、`SENTRY_SITE_ORIGIN` 为具体预览源站、`SENTRY_PROJECT=loomix-website-validation`、对应验收 DSN、`SENTRY_ORG=chansyawn`、`SENTRY_RELEASE` 和上传 token，再将该产物部署到同一预览源站。图鉴加载失败时应出现一个含原始源码行号的事件，解除阻断后可重试。上线后分别从大陆移动数据和家庭宽带触发带独立标记的受控异常，以 Sentry Issues 实际收到事件为准。

## 资源更新流程

1. 切换资源格式前，记下当前生产提交及正式站 `/resource-version.json` 中的地址，留作回滚。
2. 按[客户端资源提取](tools/extraction/README.md#提取打包与本地安装)安装本地资源，再按[网站资源管理](tools/resources/README.md#校验与发布)发布。公网复核通过后，发布命令会更新 [resource-address.json](apps/website/resource-address.json)。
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
