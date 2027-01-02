# <img src="apps/website/public/logo.svg" width="36" alt=""> 种星手帐 · Loomix

简体中文 · [English](README.en.md)

种星手帐是《星布谷地》（Petit Planet）的非官方 Wiki 与工具站，提供 15 种语言的界面和游戏资料。

[访问网站](https://loomix.fun/zh-hans) · [帮助与反馈](https://loomix.userjot.com/) · [开放数据](#使用游戏数据)

## 主要功能

- **资料查询**　浏览物品图鉴，查询友邻喜好、商店报价、星屿特产和烹饪配方。
- **实用工具**　规划花卉杂交，查找染发配方，计算配肥效果。

## 使用游戏数据

每种语言都有一份完整的 JSON 资料集，可用于制作工具、整理攻略或交给 AI 分析。

[下载简体中文资料集](https://loomix.fun/datasets/zh-hans.json) · [其他语言与字段说明（英文）](https://loomix.fun/README.md) · [版本索引](https://loomix.fun/datasets.json) · [JSON Schema](https://loomix.fun/datasets/schema.json)

例如，下载简体中文资料集并提取染发配方。

```sh
curl -fsSL https://loomix.fun/datasets/zh-hans.json -o dataset.json
jq '.hairDyeing' dataset.json > hair-dyeing.json
```

建议将所需字段作为静态数据导入项目，避免在应用运行时请求本站。更新前先对照新版 Schema 核对字段。

## 项目文档

<details>
<summary>展开文档索引</summary>

| 文档                                                               | 何时阅读                                   |
| ------------------------------------------------------------------ | ------------------------------------------ |
| [English README](README.en.md)                                     | 查看英文项目介绍和数据使用示例             |
| [贡献指南](CONTRIBUTING.md)                                        | 配置环境、选择发布前后的检查或提交 PR      |
| [Agent 协作约定](AGENTS.md)                                        | 确认全局约定、按任务查找专项指引           |
| [领域术语表](GLOSSARY.md)                                          | 统一项目命名、区分跨模块的建模概念         |
| [游戏机制与业务依据](docs/game-mechanics.md)                       | 按玩法查找游戏术语、收录依据与复核条件     |
| [游戏资料调查](.agents/skills/investigate-game-data/SKILL.md)      | 继承已验证结论，复核外部来源与修正         |
| [提取要求与规范](tools/extraction/docs/extraction-requirements.md) | 判断收录范围、处理修正或修改验收逻辑       |
| [客户端资源提取](tools/extraction/README.md)                       | 导入快照、独立导出多语言资料或安装网站资源 |
| [共享数据契约](packages/schema/README.md)                          | 确定玩法规则归属、修改数据结构与校验       |
| [公开资料英文指南模板](tools/resources/src/templates/README.md)    | 调整面向数据使用者的跨字段用法与限制       |
| [好星友市集](apps/services/README.md)                              | 联调动态行情、查询样本或维护采集账号       |
| [管理后台](apps/services/admin/README.md)                          | 接入 Cloudflare Access 或扩展后台管理功能  |
| [网站应用](apps/website/README.md)                                 | 接入页面、翻译文案、读取资料或检查发布契约 |
| [网站产品设计](.agents/skills/product-design/SKILL.md)             | 规划或审查玩家操作流程，核对跨页面影响     |
| [网站视觉设计](apps/website/DESIGN.md)                             | 选择样式与组件、对照验收网站界面           |
| [首页应用图标](.agents/skills/home-app-icons/SKILL.md)             | 生成、调整和接入首页应用图标               |
| [游戏数据同步](.agents/skills/sync-game-data/SKILL.md)             | 检查更新、评估适配、自动发布与异常恢复     |
| [网站资源管理](tools/resources/README.md)                          | 校验、发布或清理 R2 资源                   |
| [CI/CD 与部署](DEPLOYMENT.md)                                      | 部署网站、切换或回滚线上资源               |

</details>

## 许可

网站原创内容、数据和汇编中属于本站的版权及相关权利按 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) 开放，可自由修改、分享、商用和用于模型训练。欢迎注明来源「种星手帐（loomix.fun）」，不署名也可以。游戏原文、图片等第三方内容仍归各自权利人所有，即使收录在资料集中也不适用 CC0。商标权不受影响。

本仓库中项目作者有权授权的原创源代码和文档采用 [MIT 许可](LICENSE)。MIT 许可不涵盖游戏素材、从游戏客户端提取的资源包、站点名称和标志。
