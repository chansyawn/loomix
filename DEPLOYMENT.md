# CI/CD 与部署

网站部署到 Cloudflare Worker `loomix-website`。正式站与 PR 预览共用 R2 上按版本发布的数据和图片。

## PR 检查与预览

[预览工作流](.github/workflows/preview-website.yml)使用部署凭证为同仓库分支的 PR 部署通过验证的构建，并在 PR 评论中更新 `https://pr-<编号>.preview.loomix.fun`。地址公开可访问，同一 PR 更新后继续使用。

[预览检查](apps/website/scripts/verify-preview.ts)通过后，人工打开图鉴详情，确认资料和图片都能加载。切换资源时还要验证列表页签、详情直达和从顶栏搜索进入详情。

关闭或合并 PR 后自动回收预览。回收失败时在 Actions 中重跑[预览清理工作流](.github/workflows/preview-cleanup.yml)。

`Preview website` 等待 `Verify website` 成功后，按运行编号和构建批次下载产物。仅部署失败时可单独重跑部署任务。产物过期后选择 **Re-run all jobs** 重新构建。

预览和正式发布共用仓库部署令牌。同仓库 PR 的部署脚本可以使用这些令牌，可能影响生产站。仅向可信协作者和自动化开放分支写入权限，外部贡献须审查后再转入同仓库分支。

## 正式发布

[Deploy website](.github/workflows/deploy-website.yml) 将 `master` 部署到 `https://loomix.fun`。手动重新部署可在 GitHub **Actions → Deploy website → Run workflow** 触发。

正式工作流按线上 `/production-assets.json` 合并旧标签页仍可能请求的分包。分包从最后一次随当前页面发布的版本被替换时起至少保留 7 天，到期后在下一次部署清除。

历史归档失效时从当前正式站取回文件，核对清单中的 SHA-256；恢复或校验失败会中止部署。需要兼容旧标签页的回滚，请在 `master` 回退代码后走同一工作流重新发布。直接切换历史 Worker 或本地部署会绕过分包合并。验收时在发布前打开一个标签页，发布后首次进入尚未加载的路由，确认原分包 URL 仍返回 JavaScript。

GitHub Actions 仓库 Variables 保存 `CLOUDFLARE_ACCOUNT_ID`，仓库 Secrets 保存 `CLOUDFLARE_API_TOKEN` 和 `SENTRY_AUTH_TOKEN`。正式部署使用仅允许 `master` 分支的 `web-production-publisher` 环境。网站部署不需要 R2 上传密钥。

本地发布前在根目录 `.env` 设置 `CLOUDFLARE_ACCOUNT_ID` 和 `CLOUDFLARE_API_TOKEN`，在仓库根目录运行以下命令。

```sh
vp install --frozen-lockfile
vp run website#release
```

仅验证时运行 `vp run website#verify`，检查构建产物、核对本地资源绑定并执行部署 dry-run。正式与预览部署前核对已发布版本的完成标记、清单与构建绑定。全量复核见[网站资源管理](tools/resources/README.md#校验与发布)。各任务见[网站任务配置](apps/website/vite.config.ts)。

## 浏览器错误监控

正式站浏览器将异常与性能数据发往同源 `POST /monitoring`，Worker 转发至 Sentry 的 `chansyawn/loomix-website`。在 Issues 和 Explore 中用 `release` 核对网站提交，用 `resource_release` 核对资源版本。Worker 自身的异常仍在 Cloudflare Observability 查看。

在 Cloudflare Observability 的已保存查询中，用「Loomix · 正式站业务」分析排除上报请求后的调用量与 CPU 时间，用「Loomix · Sentry 隧道」核对转发状态。两者按正式站的完整上报地址区分，修改域名或上报路径时同步调整。

Sentry 的用户数按匿名标签页会话估算，禁用会话存储时仅在当前页面有效。两端保留 URL 查询参数，Sentry 沿用 SDK 的敏感字段过滤。新增自由输入或凭证相关参数时先复核两端的采集范围。

排查首屏或资料加载错误时，先看异常的 `resource` 上下文，再用 `cloudflare.document_ray` 核对首屏文档的 Worker 日志。`resource` 中的 `cloudflare.response_ray` 来自资料响应，浏览器缓存可能保留较早的值。未收到响应或浏览器未提供相应信息时，无法按该标识关联。

在 Sentry 中用 `has:resource_network` 查找按[资料加载失败阶段](apps/website/src/features/monitoring/trace-resource.ts)分组的异常。正式站仅在同一 Issue 集中发生时通知。调整标签或分组前，同步核对 Sentry 中资料加载频率告警的统计范围、新增或回归错误及已有错误升为高优先级的排除条件。

在 GitHub Actions 仓库变量中设置正式项目的公开 `SENTRY_DSN`。正式构建检测到 DSN 后启用监控，使用当前检出的 Git 提交 SHA 作为 release。构建后单独使用 `SENTRY_AUTH_TOKEN`（组织 `org:ci` 权限）创建 release、上传源码映射并完成 release。凭证缺失或上传失败会中止发布。要停用监控，移除 DSN 并重新构建部署；恢复 DSN 后再次发布即可启用。

在 GitHub Actions 仓库变量 `SENTRY_PREVIEW_DSN` 中填写 `chansyawn/loomix-website-validation` 的公开 DSN。每个同仓库 PR 的预览会自动上报到这个项目。在 Issues 中按 `environment:validation pr_number:123` 查找对应 PR 的错误，用 `release` 区分同一 PR 的不同构建。

预览构建只读取公开 DSN，上传源码映射所需的 `SENTRY_AUTH_TOKEN` 仅供发布步骤使用。日常本地开发无需配置 Sentry。

性能验收时打开图鉴、站内进入详情，再打开顶栏搜索。在预览项目的 Explore 中按 `pr_number` 查找首屏、导航和 `resource.load` spans，用 `resource.kind` 分组对照耗时。验收 INP 时交互后切走标签页。回滚性能采集时回退对应代码并重新部署，沿用原有 DSN 保持异常上报。

## 资源更新流程

网站构建要求资源绑定与当前格式一致。先发布包含所有语言的完整资源包，正式站在配套代码部署时切换版本。

1. 记录当前生产提交与正式站 `/resource-binding.json` 中的资源地址，留作回滚。历史构建的地址核对见[网站资源管理](tools/resources/README.md#版本维护与清理)。
2. 按[客户端资源提取](tools/extraction/README.md#提取打包与本地安装)安装本地资源，再按[网站资源管理](tools/resources/README.md#校验与发布)发布。确认公网验收通过，或发布命令已验证并复用现有版本。
3. 将发布命令生成的完整 [resource-address.json](apps/website/resource-address.json) 与配套网站改动一同提交 PR，按[PR 检查与预览](#pr-检查与预览)验收。网站声明中的发布时间取自资源完成标记，与网站部署时间和游戏官方更新时间无关。

回滚时一并恢复记录的网站代码和资源地址，部署后复核旧数据与图片。回收旧资源前核对在用版本和宽限期，见[网站资源管理](tools/resources/README.md#版本维护与清理)。

## Cloudflare 基础设施

[Terraform](infra/cloudflare/) 只管理生产环境。[Wrangler](apps/website/wrangler.jsonc) 随网站发布 Worker。Worker 和 R2 自动生成的 DNS 记录不要重复接管。状态桶、令牌、监控查询和域名注册续费在控制台维护。

### 生产变更

合并基础设施变更到 `master` 或在该分支手动运行 [Cloudflare Terraform](.github/workflows/cloudflare.yml) 会直接更新生产环境，包括纠正控制台产生的配置漂移。删除或替换资源需人工复核。规则集按阶段整体更新，移除其中一条规则仍属于更新，合并前检查规则完整性、顺序和 `ref`。

- GitHub 环境 `cloudflare-production` 仅允许 `master`。仓库变量 `CLOUDFLARE_ZONE_ID` 对应 `loomix.fun`。
- `R2_STATE_ACCESS_KEY_ID`、`R2_STATE_SECRET_ACCESS_KEY` 仅授予[私有状态桶](infra/cloudflare/backend.tf)对象读写权限。控制台将 `backups/` 的过期时间设为 30 天。`production/` 不设过期，锁文件必须可删除。同桶备份无法防止整个桶被误删。
- `TF_APPLY_TOKEN` 需要区域 DNS、Cache Settings、Zone Transform Rules、Zone Settings 及账户级 Workers R2 Storage 编辑权限。R2 权限覆盖账户所有桶。

### 排障与验收

- 状态意外为空时先检查后端和备份，停止应用。当前 Provider 无法导入已有 CORS 和 `r2.dev`，重新接管会覆盖线上配置。
- 当前 Provider 无法检测 `r2.dev` 开关的线上变化，删除声明也不会关闭公开访问。变更后在 R2 控制台确认资源桶的公共开发 URL 已关闭。
- 修改缓存或跨域规则后，分别带正式站和活跃预览的 `Origin` 重复请求同一版本 JSON，确认缓存命中后仍返回匹配的 CORS 头，浏览器能读取 `CF-Ray` 和资源计时。抽查缺失 WebP 的 `404` 未被缓存。
- 排查用量时，Workers 看每日请求与 `exceededCpuTime`，R2 分开看用户回源相关的 `GetObject` 和发布校验使用的 `HeadObject`。
