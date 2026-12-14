# 种星手帐 loomix.fun

[种星手帐](https://loomix.fun)是《星布谷地》的非官方工具与资料站，提供家具、服饰、生物、植物、菜肴、杂物和友邻等资料查询。

## 本地开发

在仓库根目录运行 `vp install` 安装依赖，将 [.env.example](.env.example) 复制为 `.env`。Node 与包管理器版本由 [package.json](package.json) 指定。

启动网站前在 `.env` 中选择开发资源来源。

- `LOOMIX_DEV_RESOURCES=published` 通过开发服务器代理 [resource-address.json](apps/website/resource-address.json) 绑定的资料和图片，无需下载客户端。
- `LOOMIX_DEV_RESOURCES=local` 读取 `resources/website/`，需要先安装兼容的资源包。首次提取从[客户端资源提取](tools/extraction/README.md#首次配置)开始。

运行 `vp run dev`，打开终端输出的网址。`vp run test` 运行全仓测试，`vp run build` 构建所有提供构建任务的包。单包任务使用 `vp run <包名>#<任务>`。

### 环境配置

本地项目配置只读取当前 worktree 根目录的 `.env`。按 [.env.example](.env.example) 中的使用场景填写，修改后重启开发服务器。请将旧 `.env.local`、模式文件和 Shell 中的项目配置迁入 `.env`，用 `LOOMIX_DEV_RESOURCES` 代替原来的 `VITE_RESOURCE_BASE_URL`。CI 单独注入所需变量。

生产构建固定读取已提交的资源绑定。两种开发模式均可按[网站资源管理](tools/resources/README.md#校验与发布)上传本地资源，`publish` 始终发布 `resources/website/` 的活动包。

### T3 Worktree

在 T3 的 **Settings → Projects → Actions** 导入 [t3.json](t3.json)。新 worktree 缺少 `.env` 时，「初始化 Worktree」会整份复制主 checkout 的 `.env`，包括其中的凭证。只在可信工作区使用。副本独立维护，轮换凭证时同步更新已有副本。

初始化在后台安装依赖。`local` 模式还会校验本地资源，未安装时先从共享快照提取。没有匹配的快照时下载或导入锁定版本，有多个匹配时指定快照生成并安装资源包，再重跑初始化。见[客户端资源提取](tools/extraction/README.md#首次配置)。

### T3 每日游戏数据同步

在一台已授权的机器上配置 T3 Worktree，主 checkout 的 `.env` 按提取与上传要求填写，建议使用 `published`，避免每次初始化都提取旧版本。换机前停用原任务，核对新机器的本地时区。

首次配置或[任务模板](.agents/tasks/sync-game-data.json)变更后，告诉 T3 Agent「按仓库模板注册或更新游戏数据同步任务」。模板不会自动导入。Agent 从最新 `origin/master` 读取模板，按项目和标题查找 Scheduled Tasks。没有匹配时创建，唯一匹配时只更新有差异的模板字段，保留启停状态。多项匹配或发现同一技能的旧名任务时先确认归属，避免重复注册。回读并核对任务内容、启停状态及下次执行时间。注册本身不执行同步。

**手动执行 `$sync-game-data` 和每日任务都允许公开上传资源并合并通过验收的小规模更新。** 只想检查时说「检查游戏更新」，首次配置建议先说「预演游戏数据同步」。其他执行范围和恢复方式见[游戏数据同步](.agents/skills/sync-game-data/SKILL.md)。

## 文档

| 文档                                                               | 何时阅读                               |
| ------------------------------------------------------------------ | -------------------------------------- |
| [贡献指南](CONTRIBUTING.md)                                        | 提交变更、验收预览或合并 PR            |
| [Agent 协作约定](AGENTS.md)                                        | 确认代码、文档、UI 与测试约定          |
| [领域术语表](GLOSSARY.md)                                          | 统一项目命名、区分易混淆的概念         |
| [CI/CD 与部署](DEPLOYMENT.md)                                      | 部署网站、切换或回滚线上资源           |
| [网站应用](apps/website/README.md)                                 | 接入页面、读取资料或检查发布契约       |
| [客户端资源提取](tools/extraction/README.md)                       | 导入快照、提取资料、安装或恢复本地资源 |
| [游戏数据同步](.agents/skills/sync-game-data/SKILL.md)             | 检查更新、评估适配、自动发布与异常恢复 |
| [提取要求与规范](tools/extraction/docs/extraction-requirements.md) | 修改提取规则或验收逻辑                 |
| [业务确认与调查](tools/extraction/docs/business-investigation.md)  | 复核准入依据、版本证据与待确认事项     |
| [网站资源管理](tools/resources/README.md)                          | 校验、发布或清理 R2 资源               |
| [共享数据契约](packages/schema/README.md)                          | 修改跨包数据结构或校验规则             |

## 许可

本仓库中项目作者有权授权的原创源代码和文档采用 [MIT 许可](LICENSE)。授权范围排除游戏素材、从游戏客户端提取的资源包、站点名称和标志。第三方内容遵循各自的许可，网站原创内容的授权见[网站声明](apps/website/src/features/site-info/site-notice.tsx)。
