# 发布契约检查

用发布契约检查验证真实资源是否满足网站对可见性、分组或命名的假设。所有消费者都依赖的结构与引用约束归[共享数据契约](../../../packages/schema/README.md)，客户端来源与关联依据归提取器。

## 运行方式

在仓库根目录运行 `vp run website#verify-contracts`，逐语言检查开发配置指向的本地资料。若 `VITE_RESOURCE_BASE_URL` 指向远端，该命令会拒绝运行。需要校验本地文件完整性或复核已发布版本时，按[网站资源管理](../../../tools/resources/README.md#校验与发布)选择对应命令。

## 新增检查

1. 按 [ReleaseCheck 接口](../scripts/release-checks/types.ts)在 [checks](../scripts/release-checks/checks/) 中实现一类假设，并加入[检查注册入口](../scripts/release-checks/index.ts)。检查函数只读 `WebsiteResources`，文件与网络访问由加载器负责。
2. 将预期的数据问题作为 `issues` 返回，尽量给出数据位置。用有效和失败样例覆盖规则。关键预期应独立于生产配置，否则配置写错时测试也会通过。
3. 运行 `vp run website#test`，再对实际资源运行对应的契约检查。

## 失败处理

按报告中的语言、检查名和数据位置核对资源版本、来源数据与网站假设，在出错的一层修正后重跑。一级食材标签归属变化、筛选名称与客户端不符等问题按[筛选策略](filter-policy.md)处理。
