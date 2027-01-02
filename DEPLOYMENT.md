# CI/CD 与部署

正式站运行在 Cloudflare Worker `loomix-website`，与 PR 预览共用 R2 上按版本发布的数据及按内容哈希存储的图片、视频。预览与正式发布共用部署令牌，仅向可信人员和自动化开放分支写入权限。外部代码转入同仓库分支前须审查部署脚本。

## PR 检查与预览

[预览工作流](.github/workflows/preview-website.yml)为同仓库分支的 PR 部署通过验证的构建。PR 评论提供公开地址 `https://pr-<编号>.preview.loomix.fun`，后续提交复用该地址。

- **验收**　[预览检查](apps/website/scripts/verify-preview.ts)通过后，打开图鉴详情确认资料和图片加载正常。切换资源时加测列表页签、详情直达和顶栏搜索跳转。
- **重试**　仅部署失败时重跑 `Preview website`，复用 `Verify website` 的构建产物。产物过期时选择 **Re-run all jobs**。
- **回收**　关闭或合并 PR 后自动清理。失败时重跑[预览清理工作流](.github/workflows/preview-cleanup.yml)。

## 正式发布

[Deploy production](.github/workflows/deploy-website.yml) 统一发布网站、市集和后台。手动发布在 GitHub **Actions → Deploy production → Run workflow** 选择最新 `master` 和单个目标 `website`、`market` 或 `admin`。首次上线前按[市集发布](#市集发布)完成验收。

自动发布按顺序处理 `master` 推送。[发布计划](.github/deploy-plan.sh)按各环境最近一次成功部署与当前提交的[路径差异](.github/deploy-targets.sh)选择目标。最近 20 条记录中没有可用基准时补发该端，查询失败时中止。较早的排队任务交给最新提交处理，构建期间主线更新则停止旧版本部署。若同时影响市集和调用方，先发布市集，再分别发布网站和后台。需要补发时在最新 `master` 手动选择对应目标。

- **权限**　`web-production-publisher` 环境仅允许 `master`。仓库 Variables 配置 `CLOUDFLARE_ACCOUNT_ID`，Secrets 配置 `CLOUDFLARE_API_TOKEN` 和监控用的 `SENTRY_AUTH_TOKEN`。网站部署无需 R2 上传密钥。
- **验证**　在仓库根目录运行 `vp run website#verify` 检查产物、资源绑定并执行部署 dry-run。正式与预览部署均核对线上完成标记、清单与构建绑定。全量复核见[网站资源管理](tools/resources/README.md#校验与发布)。
- **本地发布**　在根目录 `.env` 配置 `CLOUDFLARE_ACCOUNT_ID` 和 `CLOUDFLARE_API_TOKEN`，依次运行 `vp install --frozen-lockfile`、`vp run website#release`。本地发布和直接切换历史 Worker 都会绕过首发门禁与旧分包合并。

### 市集发布

GitHub 仓库变量 `MARKET_READY` 未设为 `true` 时暂停三个目标的自动发布，手动发布也只能选择市集或后台。PR 预览使用虚构样例，不绑定生产市集，后台和私有市集仅构建和执行部署预演。

1. 在 GitHub 创建仅允许 `master` 的环境 `market-production-publisher` 和 `admin-production-publisher`，共用已有的 `CLOUDFLARE_ACCOUNT_ID`。按 [Workers 权限](https://developers.cloudflare.com/workers/authorization/workers/)区分首次创建与后续更新。创建需要 Workers 产品级 Admin，创建后可为各自的发布令牌单独授予对应 Worker 的 Editor。核查网站与预览的发布令牌是否也能修改市集或后台。
2. 私有 Worker `loomix-market` 的 [Secret](https://developers.cloudflare.com/workers/configuration/secrets/) `MARKET_KEY` 只用于[账号 Cookie](apps/market/README.md#维护账号)。独立生成 32 个随机字节并用标准 Base64 编码，安全备份。用仓库外仅自己可读的文件保存单行 `MARKET_KEY=值`，切勿复用本地密钥。经确认后从已验收的最新 `master` 运行 `vp run --no-cache market#build`，在 `apps/market` 目录以目标账户执行 `vp exec wrangler deploy --env-file /dev/null --secrets-file /绝对路径/生产密钥.env`。确认 SQLite Durable Object 命名空间和定时触发器已创建，无公网路由。将独立的 `MARKET_DEPLOY_TOKEN` 配入市集发布环境，后续通过工作流选择 `market` 发布，GitHub 无需保存 `MARKET_KEY`。
3. 完成[后台发布](#后台发布)，按[维护账号](apps/market/README.md#维护账号)添加专用账号。核对授权范围、区服分配和备用覆盖。检查两个调度时段的实际采集结果并验证[邮件告警](apps/market/README.md#邮件告警)。确认网站限流命名空间独立。
4. 确认市集就绪后将仓库变量 `MARKET_READY` 设为 `true`，手动选择 `website` 发布。检查网站绑定、五服汇总、明细、补采限流和官方入口。必要时先暂停自动发布，保留命名空间和密钥，再按[回滚流程](#回滚与旧标签页)恢复网站及匹配的资源版本。

### 后台发布

1. 先按[登录与授权](apps/admin/README.md#登录与授权)为 `admin.loomix.fun` 配置 Cloudflare Access。首次创建 `loomix-admin` 或后续变更域名绑定时，除 [Worker 发布权限](#市集发布)外还需 `loomix.fun` 的 Workers Routes 写权限。
2. 配置 GitHub 仓库变量 `ACCESS_TEAM_DOMAIN`（团队域名，不带协议和路径）和 `ACCESS_AUD`（后台应用的 AUD）。使用已有的 `CLOUDFLARE_ACCOUNT_ID`。缺少任一变量会中止后台发布。
3. 经确认后从同一 `master` 运行 `vp run --no-cache admin#build`，在本地导出与仓库变量相同的两个值，在 `apps/admin` 目录执行 `vp exec wrangler deploy --env-file /dev/null --var "ACCESS_TEAM_DOMAIN:${ACCESS_TEAM_DOMAIN:?}" --var "ACCESS_AUD:${ACCESS_AUD:?}"`。将独立的 `ADMIN_DEPLOY_TOKEN` 配入后台发布环境，后续通过工作流选择 `admin` 发布。检查 [Wrangler 配置](apps/admin/wrangler.jsonc)中的自定义域名和 `MarketAdmin` 绑定，按登录与授权说明验收。后台和市集均关闭 workers.dev 及版本预览地址。

### 回滚与旧标签页

在 `master` 回退代码后通过正式工作流重新发布。工作流按线上 `/production-assets.json` 合并旧分包。最后引用分包的版本被替换后，分包至少保留 7 天，到期后的首次部署清除。归档失效时从正式站恢复并核对 SHA-256，恢复或校验失败会中止部署。

验收时保留发布前打开的标签页，发布后首次进入尚未加载的路由，确认原分包 URL 仍返回 JavaScript。

## 资源更新流程

1. 记录生产提交和正式站 `/resource-binding.json` 中的资源地址，供回滚使用。
2. 按[提交前检查](CONTRIBUTING.md#提交前检查)验收本地包，再按[网站资源管理](tools/resources/README.md#校验与发布)发布或复用资源。核对绑定并完成发布后的检查。
3. 将完整的 [resource-address.json](apps/website/resource-address.json) 与配套代码一同提交 PR，按[PR 检查与预览](#pr-检查与预览)验收。正式部署时切换版本。网站显示的资源发布时间取自资源完成标记。

回滚时一并恢复代码和资源地址，重新发布后复核旧版本的资料、图片和视频。清理前核对在用版本和宽限期，见[网站资源管理](tools/resources/README.md#版本维护与清理)。

## 浏览器错误监控

浏览器通过同源 `POST /monitoring` 将异常和性能数据经 Worker 转发到 Sentry。用 `release` 区分提交，`resource_release` 区分资源版本。Worker 自身异常查 Cloudflare Observability。

| 环境      | GitHub Actions 仓库变量 | Sentry 项目                           | 定位方式                                                |
| --------- | ----------------------- | ------------------------------------- | ------------------------------------------------------- |
| 正式站    | `SENTRY_DSN`            | `chansyawn/loomix-website`            | 在 Issues 和 Explore 中按提交 SHA 筛选                  |
| 同仓库 PR | `SENTRY_PREVIEW_DSN`    | `chansyawn/loomix-website-validation` | 在 Issues 中搜索 `environment:validation pr_number:123` |

构建只读取公开 DSN，移除或恢复后重新部署即可停用或启用监控。发布步骤用 `SENTRY_AUTH_TOKEN`（组织 `org:ci` 权限）创建 release、上传源码映射并完成 release。启用监控时，缺少令牌或上传失败会中止发布。

### 排障与验收

- **资料加载**　在 Sentry 用 `has:resource_network` 查找按[失败阶段](apps/website/src/features/monitoring/trace-resource.ts)分组的异常。查看 `resource` 上下文，用 `cloudflare.document_ray` 关联首屏 Worker 日志。资料响应的 `cloudflare.response_ray` 可能来自缓存或缺失。
- **告警**　正式站资料加载异常仅在同一 Issue 集中发生时通知。调整分组或标签前，复核频率告警的统计范围，以及新增、回归和升为高优先级错误的排除条件。
- **流量**　在 Cloudflare 已保存查询中用「Loomix · 正式站业务」查排除上报后的调用量和 CPU 时间，用「Loomix · Sentry 隧道」查转发状态。域名或上报路径变化时同步更新两处完整地址。
- **性能**　在预览站从图鉴进入详情，打开顶栏搜索，交互后切走标签页以验收 INP。在 Explore 按 `pr_number` 查看首屏、导航和 `resource.load` spans，按 `resource.kind` 对照耗时。仅回滚性能采集时保留 DSN，回退代码并重新部署。
- **采集范围**　Sentry 按匿名标签页会话估算用户数，禁用会话存储时仅在当前页面有效。两端保留 URL 查询参数，Sentry 使用 SDK 的敏感字段过滤。新增自由输入或凭证参数前复核两端采集范围。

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
- 修改缓存或跨域规则后，分别带正式站和活跃预览的 `Origin` 重复请求同一版本 JSON，确认缓存命中后仍返回匹配的 CORS 头，浏览器能读取 `CF-Ray` 和资源计时。抽查缺失 WebP 和 MP4 的 `404` 未被缓存，并在生活指南内播放视频、拖动进度条。
- 排查用量时，Workers 看每日请求与 `exceededCpuTime`，R2 分开看用户回源相关的 `GetObject` 和发布校验使用的 `HeadObject`。
