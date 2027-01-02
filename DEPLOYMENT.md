# CI/CD 与部署

网站和服务端分别部署为两个 Cloudflare Worker。网站只通过命名入口 `Market` 读写市集报价，服务端的 HTTP 入口提供管理后台。各环境只读共用公开的 R2 资料和媒体。

| 环境      | 网站                                             | 后台                                                         | 市集                          |
| --------- | ------------------------------------------------ | ------------------------------------------------------------ | ----------------------------- |
| 同仓库 PR | `pr-<编号>.preview.loomix.fun`                   | 无                                                           | 公开样例，不连接账号池        |
| Staging   | [staging.loomix.fun](https://staging.loomix.fun) | [admin.staging.loomix.fun](https://admin.staging.loomix.fun) | Access 保护，独立测试账号     |
| 正式      | [loomix.fun](https://loomix.fun)                 | [admin.loomix.fun](https://admin.loomix.fun)                 | 正式账号，只有后台需要 Access |

正式网站与 PR 预览共用部署令牌。分支写入权限只授予可信维护者和自动化，外部代码转入同仓库分支前须审查部署脚本。

## PR 检查与预览

[预览工作流](.github/workflows/preview-website.yml)为同仓库分支的 PR 部署通过验证的构建。PR 评论提供公开地址 `https://pr-<编号>.preview.loomix.fun`，后续提交复用该地址。

- **验收**　[预览检查](apps/website/scripts/verify-preview.ts)通过后，打开图鉴详情确认资料和图片加载正常。切换资源时加测列表页签、详情直达和顶栏搜索跳转。
- **重试**　仅部署失败时重跑 `Preview website`，复用 `Verify website` 的构建产物。产物过期时选择 **Re-run all jobs**。
- **回收**　关闭或合并 PR 后自动清理。失败时重跑[预览清理工作流](.github/workflows/preview-cleanup.yml)。

## Staging 联调

从 GitHub **Actions → [Deploy staging](.github/workflows/deploy-staging.yml) → Run workflow** 选择 `master` 运行工作流，在 `source` 填已审查的同仓库分支名或开放 PR 编号。工作流[固定提交](.github/staging-source.sh)，复用[两端发布流程](.github/workflows/publish-workers.yml)。构建任务不持有发布令牌，发布任务只执行 `master` 的脚本。新版本会运行所选分支的代码并能访问已有测试账号，请先审核该分支。变更部署配置时需同步核对主线的发布配置。

- **覆盖范围**　同一时间只有一套 Staging。重复部署保留测试密钥、账号和 Durable Object 数据。测试站和测试后台均需 GitHub 登录，发布后从工作流摘要打开。
- **联调**　在[测试后台](https://admin.staging.loomix.fun/market)添加或启用测试账号。查看五服菜市和商店，打开明细并补采，确认冷却期间复用结果。用 [Workers Logs](apps/services/README.md#采集监控) 核对 `loomix-services-staging` 的两轮定时采集。空样本需结合上游记录数判断。完成后停用账号，避免与本地同时切换角色。
- **部署预演**　在仓库根目录运行 `CLOUDFLARE_ENV=staging vp run --no-cache services#build` 和 `CLOUDFLARE_ENV=staging vp run --no-cache website#verify-deployment`。网站在 Vite 构建时选定环境，生成的 Wrangler 配置已展开，部署脚本核对目标和绑定。不要对该产物再次传入 `--env`。

### Staging 首次配置

1. 按[后台授权](apps/services/admin/README.md#登录与授权)为两个测试域名分别创建覆盖全部路径的 Access 应用，复用管理员白名单和 GitHub 登录。使用独立受众，后台只接受测试后台的 AUD。
2. 建立只允许 `master` 的 GitHub Environment `staging-publisher`，将测试后台 AUD 保存为环境变量 `STAGING_ACCESS_AUD`。复用仓库变量 `ACCESS_TEAM_DOMAIN`、`CLOUDFLARE_ACCOUNT_ID` 和[验收项目](#浏览器错误监控)的 DSN。按[服务端发布](#服务端发布)生成并备份独立的 `MARKET_KEY`。
3. 先完成两端预演，再在 `apps/services` 运行下面的命令。将 `ACCESS_TEAM_DOMAIN` 和 `STAGING_ACCESS_AUD` 导出到当前终端，使用具备 Worker 创建和域名绑定权限的身份。

   ```sh
   vp exec wrangler deploy dist/server/index.js --no-bundle --env staging --env-file /dev/null \
     --domain admin.staging.loomix.fun --secrets-file /绝对路径/测试密钥.env \
     --var "ACCESS_TEAM_DOMAIN:${ACCESS_TEAM_DOMAIN:?}" --var "ACCESS_AUD:${STAGING_ACCESS_AUD:?}"
   cd ../website
   vp exec wrangler deploy --config dist/server/wrangler.json --env-file /dev/null --domain staging.loomix.fun
   ```

4. 确认两个域名未登录时均跳转到 Access，检查 `loomix-website-staging` 只绑定 `loomix-services-staging#Market`，服务端有独立的 SQLite Durable Object 和每五分钟的 Cron。为这两个 Worker 创建仅有 Individual Workers Editor 的令牌，存为 `staging-publisher` 的 Secret `STAGING_DEPLOY_TOKEN`。执行一次手动发布，核对域名、调度和账号仍然有效。

## 正式发布

[Deploy production](.github/workflows/deploy-website.yml) 分别发布网站 `loomix-website` 和服务端 `loomix-services`。服务端包含市集采集和管理后台。手动发布从 GitHub **Actions → Deploy production → Run workflow** 选择最新 `master` 和单个目标 `website` 或 `services`。首次上线前按[服务端发布](#服务端发布)验收。

首发验收后，每次 `master` 推送都走[共用工作流](.github/workflows/publish-workers.yml)。全仓校验后并行构建，两个产物都通过预演后，先发布服务端，成功后再发布网站。正式发布串行排队，在校验和每端发布前核对最新主线，旧任务不能覆盖新提交。手动单端发布只构建所选目标。基础设施由[单独的工作流](#cloudflare-基础设施)处理。

两个发布环境都只允许 `master`，共用仓库变量 `CLOUDFLARE_ACCOUNT_ID`。按 [Workers 权限](https://developers.cloudflare.com/workers/authorization/workers/)给每枚令牌单独授予对应 Worker 的 Editor，避免账户级写权限。域名在首发时绑定。日常部署不声明路由，避免每次写入区域配置。新增或变更自定义域名需要 `loomix.fun` 的 Workers Routes 写权限，保留 `loomix.fun` 仅发布正式站、`preview.loomix.fun` 仅发布 PR 预览的设置。

| 目标       | GitHub 环境                     | 部署令牌                                           |
| ---------- | ------------------------------- | -------------------------------------------------- |
| `website`  | `web-production-publisher`      | 仓库 Secret `CLOUDFLARE_API_TOKEN`，与网站预览共用 |
| `services` | `services-production-publisher` | 该环境的 Secret `SERVICES_DEPLOY_TOKEN`            |

- **网站验证**　在仓库根目录运行 `vp run website#verify` 检查产物、资源绑定并执行部署预演。正式与预览部署均核对线上完成标记、清单与构建绑定。部署无需 R2 上传密钥，监控令牌见[浏览器错误监控](#浏览器错误监控)。全量复核见[网站资源管理](tools/resources/README.md#校验与发布)。
- **网站本地发布**　在根目录 `.env` 配置 `CLOUDFLARE_ACCOUNT_ID` 和 `CLOUDFLARE_API_TOKEN`，依次运行 `vp install --frozen-lockfile`、`vp run website#release`。本地发布和直接切换历史 Worker 都会绕过首发门禁与旧分包合并。

### 服务端发布

GitHub 仓库变量 `MARKET_READY` 未设为 `true` 时暂停两端自动发布，工作流只允许手动发布 `services`。PR 只部署网站，用内置样例模拟市集，不绑定生产服务端。服务端在 PR 中构建并执行部署预演。

1. 按[登录与授权](apps/services/admin/README.md#登录与授权)为 `admin.loomix.fun` 配置 Cloudflare Access。设置 GitHub 仓库变量 `ACCESS_TEAM_DOMAIN`（团队域名，不带协议和路径）和 `ACCESS_AUD`（后台应用的 AUD）。缺少任一变量会中止服务端发布。
2. 为[账号 Cookie](apps/services/README.md#维护账号)独立生成 32 个随机字节，用标准 Base64 编码并安全备份。在仓库外仅自己可读的文件中保存单行 `MARKET_KEY=值`。不要复用本地密钥或将密钥交给 GitHub。
3. 首次创建 Worker 需要 Workers 产品级 Admin。确认上线后，在已验收的最新 `master` 上使用目标账户，将两个 Access 变量导出到当前终端，执行以下命令。后续更新由工作流保留已有的 [Worker Secret](https://developers.cloudflare.com/workers/configuration/secrets/)。

   ```sh
   vp run --no-cache services#build
   cd apps/services
   vp exec wrangler deploy dist/server/index.js --no-bundle --env-file /dev/null --domain admin.loomix.fun \
     --secrets-file /绝对路径/生产密钥.env \
     --var "ACCESS_TEAM_DOMAIN:${ACCESS_TEAM_DOMAIN:?}" --var "ACCESS_AUD:${ACCESS_AUD:?}"
   ```

4. 核对后台域名、[服务端配置](apps/services/wrangler.jsonc)中的 SQLite Durable Object 和定时触发器。保持 workers.dev 和版本预览地址关闭。创建只面向 `loomix-services` 的发布令牌，存入上表对应环境。验证后台登录、拒绝访问和退出登录，再[添加专用账号](apps/services/README.md#维护账号)，检查区服分配、备用覆盖、两个调度时段的采集结果和[邮件告警](apps/services/README.md#邮件告警)。
5. 确认服务端就绪后将 `MARKET_READY` 设为 `true`，手动选择 `website` 发布。检查网站的 `Market` 入口绑定、五服汇总、明细、补采限流和官方入口。必要时先暂停自动发布，保留命名空间和密钥，再按[回滚流程](#回滚与旧标签页)恢复网站及匹配的资源版本。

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
| Staging   | `SENTRY_PREVIEW_DSN`    | `chansyawn/loomix-website-validation` | 按 `environment:staging` 和提交 SHA 筛选                |
| 同仓库 PR | `SENTRY_PREVIEW_DSN`    | `chansyawn/loomix-website-validation` | 在 Issues 中搜索 `environment:validation pr_number:123` |

构建只读取公开 DSN，移除或恢复后重新部署即可停用或启用监控。发布步骤用 `SENTRY_AUTH_TOKEN`（组织 `org:ci` 权限）创建 release、上传源码映射并完成 release。启用监控时，缺少令牌或上传失败会中止发布。

### 排障与验收

- **资料加载**　在 Sentry 用 `has:resource_network` 查找按[失败阶段](apps/website/src/features/monitoring/trace-resource.ts)分组的异常。查看 `resource` 上下文，用 `cloudflare.document_ray` 关联首屏 Worker 日志。资料响应的 `cloudflare.response_ray` 可能来自缓存或缺失。
- **告警**　正式站资料加载异常仅在同一 Issue 集中发生时通知。调整分组或标签前，复核频率告警的统计范围，以及新增、回归和升为高优先级错误的排除条件。
- **流量**　在 Cloudflare 已保存查询中用「Loomix · 正式站业务」查排除上报后的调用量和 CPU 时间，用「Loomix · Sentry 隧道」查转发状态。域名或上报路径变化时同步更新两处完整地址。
- **性能**　在预览站从图鉴进入详情，打开顶栏搜索，交互后切走标签页以验收 INP。在 Explore 按 `pr_number` 查看首屏、导航和 `resource.load` spans，按 `resource.kind` 对照耗时。仅回滚性能采集时保留 DSN，回退代码并重新部署。
- **采集范围**　Sentry 按匿名标签页会话估算用户数，禁用会话存储时仅在当前页面有效。两端保留 URL 查询参数，Sentry 使用 SDK 的敏感字段过滤。新增自由输入或凭证参数前复核两端采集范围。

## Cloudflare 基础设施

[Terraform](infra/cloudflare/) 管理正式区域与共享资源桶，跨域来源包含正式站、PR 预览和 Staging 网站。[Wrangler](apps/website/wrangler.jsonc) 负责应用发布。Worker 和 R2 自动生成的 DNS 记录不要重复接管。状态桶、令牌、监控查询和域名注册续费在控制台维护。

### 生产变更

合并基础设施变更到 `master` 或在该分支手动运行 [Cloudflare Terraform](.github/workflows/cloudflare.yml) 会直接更新生产环境，包括纠正控制台产生的配置漂移。删除或替换资源需人工复核。规则集按阶段整体更新，移除其中一条规则仍属于更新，合并前检查规则完整性、顺序和 `ref`。

- GitHub 环境 `cloudflare-production` 仅允许 `master`。仓库变量 `CLOUDFLARE_ZONE_ID` 对应 `loomix.fun`。
- `R2_STATE_ACCESS_KEY_ID`、`R2_STATE_SECRET_ACCESS_KEY` 仅授予[私有状态桶](infra/cloudflare/backend.tf)对象读写权限。控制台将 `backups/` 的过期时间设为 30 天。`production/` 不设过期，锁文件必须可删除。同桶备份无法防止整个桶被误删。
- `TF_APPLY_TOKEN` 需要区域 DNS、Cache Settings、Zone Transform Rules、Zone Settings 及账户级 Workers R2 Storage 编辑权限。R2 权限覆盖账户所有桶。

### 排障与验收

- 状态意外为空时先检查后端和备份，停止应用。当前 Provider 无法导入已有 CORS 和 `r2.dev`，重新接管会覆盖线上配置。
- 当前 Provider 无法检测 `r2.dev` 开关的线上变化，删除声明也不会关闭公开访问。变更后在 R2 控制台确认资源桶的公共开发 URL 已关闭。
- 修改缓存或跨域规则后，分别带正式站、Staging 和活跃预览的 `Origin` 重复请求同一版本 JSON，确认缓存命中后仍返回匹配的 CORS 头，浏览器能读取 `CF-Ray` 和资源计时。抽查缺失 WebP 和 MP4 的 `404` 未被缓存，并在生活指南内播放视频、拖动进度条。
- 排查用量时，Workers 看每日请求与 `exceededCpuTime`，R2 分开看用户回源相关的 `GetObject` 和发布校验使用的 `HeadObject`。
