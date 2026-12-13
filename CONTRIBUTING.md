# 贡献指南

## 提交规范

提交信息和 PR 标题使用 Conventional Commits 和中文描述，例如 `feat: 添加家具筛选`。通常省略 scope，需要时可用 `fix(website): 修复图片加载`。允许的类型见 [PR 标题检查](.github/workflows/pr-title.yml)。

## 提交 PR

只有仓库协作者可以创建 PR。其他用户可以通过 Issues 提交问题或建议。

1. 从最新 `master` 创建功能分支，每个 PR 聚焦一项变更。
2. 提交前运行 `vp run ready`，完成静态检查、全仓测试和构建。若网站资源格式或派生资料结构有变，先按[共享数据契约](packages/schema/README.md#资料集图片与发布)重新打包并安装本地资源。此时用 `VITE_RESOURCE_BASE_URL=resources/website vp run ready` 验证本地版本，并在相同环境下按[网站应用](apps/website/README.md#发布契约检查)检查发布契约。
3. 从同仓库分支向 `master` 创建 PR，说明目的、实现要点、影响范围和验证结果，页面改动附人工验收结果。
4. 检查通过后，打开 PR 评论中的预览验收，使用 **Squash and merge**。PR 标题不带编号，合并提交使用 `PR 标题 (#编号)`，正文使用 PR 描述。

## 合并限制

主分支保护与必需检查以 [GitHub ruleset](https://github.com/chansyawn/loomix/rules/27083719) 为准。预览部署或回收失败时查[CI/CD 与部署](DEPLOYMENT.md#pr-检查与预览)。合并后可手动删除已用完的功能分支。
