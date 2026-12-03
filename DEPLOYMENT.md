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

## 资源更新流程

1. 切换资源格式前，保留当前生产部署并记下对应提交及正式站 `/resource-version.json` 中的地址。暂停共享图片回收。
2. 按[客户端资源提取](tools/extraction/README.md#提取打包与本地安装)安装本地资源，再按[网站资源管理](tools/resources/README.md#校验与发布)发布。公网复核通过后，发布命令会更新 [resource-address.json](apps/website/resource-address.json)。
3. 将地址文件与配套的契约、网站改动一同提交 PR。移除仍指向旧版本的 `VITE_RESOURCE_BASE_URL` 覆盖。预览检查使用实际站点 Origin 抽查 CORS。人工验收家具列表、星海列表和图鉴详情各自发起一个首批业务 JSON 请求，并检查搜索跳转、花卉和染发工具及返回行为。

回滚时恢复记录的旧部署或配套的网站代码与资源地址，复核旧数据与图片。旧版本退出使用满 30 天且无需用于回滚后，按显式版本前缀单独退役。所有保留版本使用新清单后恢复正常回收。[网站资源管理](tools/resources/README.md#版本维护与清理)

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

修改后，分别带正式站和活跃预览的 `Origin` 连续 GET 同一版本的 `zh-CN/lists/catalog.json`，确认出现 `CF-Cache-Status: HIT` 且 CORS 响应头匹配。抽查缺失 WebP 的 `404` 带 `no-store`，再运行 `vp run resources verify` 校验发布标记和资源。

排查用量时，Workers 看每日请求与 `exceededCpuTime`。R2 按每千次详情访问比较用户回源的 `GetObject`，单独统计发布上传、`HeadObject` 及公网校验读取。
