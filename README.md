# 种星手帐 loomix.fun

[种星手帐](https://loomix.fun)是《星布谷地》的非官方工具与资料站，提供家具、服饰、生物、植物、菜肴、杂物和友邻等资料查询。

## 使用游戏数据

欢迎下载资料制作工具、整理攻略，或让 AI 帮你分析。每种语言都有一份完整的 JSON 文件，包含物品、商店报价、友邻、染发配方等资料。无需启动网站或逐页抓取。

- [下载简体中文资料集](https://loomix.fun/datasets/zh-hans.json) · [其他语言与字段说明（英文）](https://loomix.fun/README.md)
- [版本与下载索引](https://loomix.fun/datasets.json) · [JSON Schema](https://loomix.fun/datasets/schema.json)

建议把文件下载到本地，按需提取字段，作为静态数据导入项目。资料结构会随网站功能调整，不建议在应用运行时直接请求本站。更新时先对照新版 Schema 检查用到的字段，再替换本地文件。

例如，下载简体中文资料并从中提取染发配方，交给 AI 分析或导入自己的工具。

```sh
curl -fsSL https://loomix.fun/datasets/zh-hans.json -o dataset.json
jq '.hairDyeing' dataset.json > hair-dyeing.json
```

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

### 游戏数据同步

在 `.env` 中配置提取和上传所需的变量，运行 `$sync-game-data` 同步客户端更新。也可指定仅更新外部资料或补录物品，沿用锁定快照。详见[游戏数据同步](.agents/skills/sync-game-data/SKILL.md)。

## 文档

| 文档                                                               | 何时阅读                               |
| ------------------------------------------------------------------ | -------------------------------------- |
| [贡献指南](CONTRIBUTING.md)                                        | 提交变更、验收预览或合并 PR            |
| [Agent 协作约定](AGENTS.md)                                        | 确认代码、文档、UI 与测试约定          |
| [领域术语表](GLOSSARY.md)                                          | 统一项目命名、区分易混淆的概念         |
| [CI/CD 与部署](DEPLOYMENT.md)                                      | 部署网站、切换或回滚线上资源           |
| [网站应用](apps/website/README.md)                                 | 接入页面、读取资料或检查发布契约       |
| [网站视觉设计](apps/website/DESIGN.md)                             | 选择样式与组件、对照验收网站界面       |
| [客户端资源提取](tools/extraction/README.md)                       | 导入快照、提取资料、安装或恢复本地资源 |
| [游戏数据同步](.agents/skills/sync-game-data/SKILL.md)             | 检查更新、评估适配、自动发布与异常恢复 |
| [提取要求与规范](tools/extraction/docs/extraction-requirements.md) | 修改提取规则或验收逻辑                 |
| [业务确认与调查](tools/extraction/docs/business-investigation.md)  | 复核准入依据、版本证据与待确认事项     |
| [网站资源管理](tools/resources/README.md)                          | 校验、发布或清理 R2 资源               |
| [共享数据契约](packages/schema/README.md)                          | 修改跨包数据结构或校验规则             |

## 许可

网站原创内容、数据和汇编中属于本站的版权及相关权利按 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) 开放，可自由修改、分享、商用和用于模型训练。欢迎注明来源「种星手帐（loomix.fun）」，不署名也可以。游戏原文、图片等第三方内容仍归各自权利人所有，即使收录在资料集中也不适用 CC0。商标权不受影响。

本仓库中项目作者有权授权的原创源代码和文档采用 [MIT 许可](LICENSE)。MIT 许可不涵盖游戏素材、从游戏客户端提取的资源包、站点名称和标志。
