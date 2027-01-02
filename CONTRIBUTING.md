# 贡献指南

网站问题、资料纠错和功能建议请提交到[反馈社区](https://loomix.userjot.com/)。源码、数据结构或构建问题可通过 [GitHub Issues](https://github.com/chansyawn/loomix/issues) 反馈。

## 本地开发

在仓库根目录使用 Vite+。Node 与包管理器版本见 [package.json](package.json)。首次启动前，若缺少 `.env`，将 [.env.example](.env.example) 复制为 `.env`。默认配置可直接使用已发布的游戏资源。

```sh
vp install
vp run dev
```

打开[网站](http://localhost:3250)或[管理后台](http://localhost:3251)。全仓测试和构建分别运行 `vp run test`、`vp run build`，单包任务使用 `vp run <包名>#<任务>`。

## 环境配置

本地从当前 worktree 根目录的 `.env` 读取项目配置，修改后重启开发服务器。市集测试账号凭据单独管理。CI 单独注入变量。`LOOMIX_DEV_RESOURCES` 选择开发服务器的资源来源。

- `published`（默认）通过开发服务器代理 [resource-address.json](apps/website/resource-address.json) 绑定的资料、图片和视频。
- `local` 读取当前工作区的 `resources/website/`。按[客户端资源提取](tools/extraction/README.md#首次配置)准备快照并安装资源包。

默认生产构建读取工作区的 [resource-address.json](apps/website/resource-address.json)，独立于开发服务器的资源选择。

在根目录 `.env` 设置 `LOOMIX_DEV_MARKET=demo`（演示）或 `live`（专用测试账号）。两种模式都由 `vp run dev` 启动网站和服务端，服务端同时提供管理后台和本地定时采集。真实模式的本地密钥 `MARKET_COOKIE_KEY` 也在根目录 `.env` 配置，见[好星友市集](apps/services/README.md#本地联调)。

### T3 Worktree

在 T3 的 **Settings → Projects → Actions** 导入 [t3.json](t3.json)。「初始化 Worktree」保留已有 `.env`。新文件只继承主工作区的 `LOOMIX_DEV_RESOURCES`、`LOOMIX_DEV_MARKET`、`LOOMIX_DATA_ROOT`，主工作区没有配置时从 [.env.example](.env.example) 读取这三项。新建 `live` 工作区时单独生成 `MARKET_COOKIE_KEY`，不复制主工作区的密钥或账号。发布和诊断凭据按需在当前工作区单独配置。

初始化会安装依赖并检查两个开发模式。已有 `.env` 缺少模式时补齐配置，`live` 模式缺少密钥时先按[本地联调](apps/services/README.md#本地联调)恢复原密钥或为新账号生成独立密钥，再重跑初始化。`local` 模式还会校验资源，缺失时从共享快照提取。没有匹配快照时下载或导入锁定版本，匹配多个时指定快照生成并安装资源包，再重跑初始化。

## 提交规范

提交信息和 PR 标题采用 Conventional Commits 和中文描述，如 `feat: 添加家具筛选`。通常省略 scope，必要时可用 `fix(website): 修复图片加载`。允许的类型见 [PR 标题检查](.github/workflows/pr-title.yml)。

## 提交前检查

按当前分支使用的资源选择检查。两个 [ready 任务](package.json) 都会先运行 `vp run validate`，覆盖静态检查、多语言检查、全仓测试和预发布来源校验。

| 场景                         | 在仓库根目录依次运行                                 |
| ---------------------------- | ---------------------------------------------------- |
| 普通改动，沿用已发布资源     | `vp run ready`                                       |
| 更新资源，发布前验收本地包   | `vp run ready:local`                                 |
| 发布或复用资源后，提交 PR 前 | `vp run --no-cache resources verify`、`vp run ready` |

游戏资料、资源格式或派生资料结构变化时，先[重新打包并安装](tools/extraction/README.md#提取打包与本地安装)。旧绑定与新格式可能不兼容，发布前用本地包验证[网站发布契约](apps/website/README.md#发布契约检查)和构建，通过后可在本地提交。按[资源更新流程](DEPLOYMENT.md#资源更新流程)发布或复用资源后，核对绑定，验证公网资源和生产构建。

## 提交 PR

1. 从最新 `master` 创建同仓库分支，每个 PR 聚焦一项变更。
2. 完成对应的[提交前检查](#提交前检查)。
3. 向 `master` 提交 PR，说明目的、实现要点、影响范围和验证结果。页面改动附人工验收结果。
4. 按 [GitHub ruleset](https://github.com/chansyawn/loomix/rules/27083719) 确认必需检查通过，按 [CI/CD 与部署](DEPLOYMENT.md#pr-检查与预览)验收预览。使用 **Squash and merge**，PR 标题省略编号，合并提交使用 `PR 标题 (#编号)`，正文沿用 PR 描述。
