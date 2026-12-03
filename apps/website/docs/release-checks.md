# 发布契约检查

用发布契约检查验证真实资源是否满足网站对可见性、分组或命名的假设。所有消费者都依赖的结构与引用约束归[共享数据契约](../../../packages/schema/README.md)，客户端来源与关联依据归提取器。

## 运行方式

以下命令均在仓库根目录运行。

| 检查对象                     | 命令                                                             |
| ---------------------------- | ---------------------------------------------------------------- |
| 封存的提取结果及网站投影规则 | `vp run @loomix/extraction#package --extraction <extraction-id>` |
| 开发配置指向的本地资源目录   | `vp run website#verify-contracts`                                |
| 生产配置指向的已发布资源     | `vp run website#verify-release`                                  |

打包执行可见性、分组、命名和搜索目的地检查。本地校验覆盖清单、全部文件、WebP 和页面引用。日常远端校验覆盖完成标记、清单、代表性页面和图片及 CORS。新候选版本发布时复核公网全部页面 JSON。[网站资源管理](../../../tools/resources/README.md#校验与发布)

## 新增检查

1. 按 [ReleaseCheck 接口](../../../tools/extraction/src/resource-package/checks/types.ts)在 [checks](../../../tools/extraction/src/resource-package/checks/checks/) 中实现一类假设，并加入[检查注册入口](../../../tools/extraction/src/resource-package/checks/index.ts)。检查函数读取游戏资料集和搜索索引。
2. 将预期的数据问题作为 `issues` 返回，尽量给出数据位置。用有效和失败样例覆盖规则。关键预期应独立于生产配置，否则配置写错时测试也会通过。
3. 运行 `vp run @loomix/extraction#test`，再用真实提取结果打包验证。

## 失败处理

按报告中的检查名和数据位置核对资源版本、来源数据与网站假设，在出错的一层修正后重跑。新一级食材标签缺少归属、同级标签重名等问题按[标签筛选策略](tag-filter-policy.md)处理。
