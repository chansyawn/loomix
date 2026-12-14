---
name: sync-game-data
description: 检查国服 PC 客户端更新，将最新游戏数据和图片同步到 Loomix。
---

# 游戏数据同步

在独立 worktree 中从最新 `origin/master` 开始。只要求检查或预演时，在对应步骤结束。继续已有任务时沿用原授权，核对候选摘要后复用分支、快照、已上传资源和 PR。

1. **检查更新**。运行 `vp run --no-cache @loomix/extraction#client -- check`，对比数据和资源修订。无变化且没有待处理的同步时结束。
2. **提取数据**。按[客户端资源提取](../../../tools/extraction/README.md)下载 `output` 指向的候选版本，用同一清单更新客户端锁。复核提取配置、花卉配方、补录物品和任务提示，再用完整快照 ID 执行 `refresh --snapshot <ID> --install`。
3. **本地预演**。对照[业务确认与调查](../../../tools/extraction/docs/business-investigation.md)核实条目、图片、关联和各语言变化。根据客户端证据适配提取逻辑并补充测试。运行 `vp run ready:local`，按[网站资源管理](../../../tools/resources/README.md#校验与发布)校验并预演发布。
4. **发布资源**。确认待公开文件的来源和范围，新增类型或异常文件先独立审查。执行 `publish`，核对资源绑定，运行 `vp run --no-cache resources verify` 和 `vp run ready`。
5. **提交与验收**。按[贡献指南](../../../CONTRIBUTING.md)提交 PR，说明修订、差异、验证结果和回滚目标。请独立审查者只读复核最终提交及证据，跟踪 CI 并验收预览。仅合并本任务中审查和检查均通过的小规模更新，用 `expectedHeadSha` 锁定已审查提交。按[部署指南](../../../DEPLOYMENT.md)核对正式部署、资源绑定和页面。

上传和合并前都要确认主分支与候选未变、没有并发同步、主分支部署成功且线上绑定一致。部署中可先做本地预演。网络中断时先核实远端结果再重试。遇到大范围变化、证据不足或反复失败时保留进度并报告，不放宽校验、不改权限或发布流程、不清理历史资源。
