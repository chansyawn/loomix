# 贡献指南

网站问题、资料纠错和功能建议请提交到[反馈社区](https://loomix.userjot.com/)。源码、数据结构或构建问题可通过 [GitHub Issues](https://github.com/chansyawn/loomix/issues) 反馈。

## 本地开发

在仓库根目录使用 Vite+。Node 与包管理器版本见 [package.json](package.json)。首次启动前，若缺少 `.env`，将 [.env.example](.env.example) 复制为 `.env`。默认配置可直接使用已发布的游戏资源。

```sh
vp install
vp run dev
```

打开终端输出的网址。全仓测试和构建分别运行 `vp run test`、`vp run build`，单包任务使用 `vp run <包名>#<任务>`。

## 环境配置

本地仅从当前 worktree 根目录的 `.env` 读取项目配置，修改后重启开发服务器。CI 单独注入变量。`LOOMIX_DEV_RESOURCES` 选择开发服务器的资源来源。

- `published`（默认）通过开发服务器代理 [resource-address.json](apps/website/resource-address.json) 绑定的资料、图片和视频。
- `local` 读取当前工作区的 `resources/website/`。按[客户端资源提取](tools/extraction/README.md#首次配置)准备快照并安装资源包。

生产构建使用仓库提交的资源绑定。[网站资源管理](tools/resources/README.md#校验与发布)中的 `publish` 始终发布本地活动包。

### T3 Worktree

在 T3 的 **Settings → Projects → Actions** 导入 [t3.json](t3.json)。「初始化 Worktree」会为缺少 `.env` 的工作区复制主 checkout 的整份配置（含凭证）。仅在可信工作区使用，轮换凭证时同步更新已有副本。

初始化会安装依赖。`local` 模式还会校验资源，缺失时从共享快照提取。没有匹配快照时下载或导入锁定版本，匹配多个时指定快照生成并安装资源包，再重跑初始化。

## 提交规范

提交信息和 PR 标题采用 Conventional Commits 和中文描述，如 `feat: 添加家具筛选`。通常省略 scope，必要时可用 `fix(website): 修复图片加载`。允许的类型见 [PR 标题检查](.github/workflows/pr-title.yml)。

## 提交 PR

1. 从最新 `master` 创建同仓库分支，每个 PR 聚焦一项变更。
2. 提交前运行 `vp run ready` 完成静态检查、全仓测试和构建。网站资源格式或派生资料结构有变时，先按[共享数据契约](packages/schema/README.md#资料集图片与发布)重新打包并安装本地资源，发布前再运行 `vp run ready:local` 验证本地构建和[发布契约](apps/website/README.md#发布契约检查)。
3. 向 `master` 提交 PR，说明目的、实现要点、影响范围和验证结果。页面改动附人工验收结果。
4. 按 [GitHub ruleset](https://github.com/chansyawn/loomix/rules/27083719) 确认必需检查通过，按 [CI/CD 与部署](DEPLOYMENT.md#pr-检查与预览)验收预览。使用 **Squash and merge**，PR 标题省略编号，合并提交使用 `PR 标题 (#编号)`，正文沿用 PR 描述。
