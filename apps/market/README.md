# 好星友市集

网站通过 Service Binding 访问独立的 `loomix-market` Worker。国服、国际服各用一个 Durable Object 串行操作账号，每五分钟按区服和品类采集一轮。访客可以查看样本、刷新指定物品，不能指定上游地址、角色或商品 ID。口径见[游戏机制与业务依据](../../docs/game-mechanics.md#好星友市集)，首次上线见[CI/CD 与部署](../../DEPLOYMENT.md#市集发布)。

## 本地联调

按[贡献指南](../../CONTRIBUTING.md#环境配置)准备根目录 `.env`。显式设置 `LOOMIX_DEV_MARKET`，然后在根目录运行 `vp run dev`。网站和市集 Worker 使用本地绑定与 Durable Objects，启动时采集一次，之后每五分钟触发一次。端口看终端输出。

| 模式   | 数据与配置                                                                                                                       |
| ------ | -------------------------------------------------------------------------------------------------------------------------------- |
| `demo` | 生成五服的虚构报价，无需账号，重启后重置。可通过响应头 `X-Loomix-Sample: demo` 确认。                                            |
| `live` | 使用专用测试账号访问官方服务。先运行 `vp run market:account`，选择本地，至少添加一个账号。会话保存在当前工作区，缺少配置会报错。 |

本地凭据仅保存在未纳入版本控制的 `apps/market/.dev.vars`。更改配置后重启开发服务器。同一测试账号只开一个联调进程，避免多个进程同时切换角色。请勿使用生产账号或向外网开放联调服务。PR 预览只使用独立的虚构样本，不绑定生产服务。

运行 `vp run market#test` 验证采集、会话和接口。用 `vp run market#build:local` 或 `vp run market#build` 分别检查本地或已发布资料的映射，并执行 Wrangler 部署预演。构建使用与网站相同的资源绑定。若商品 ID 冲突或映射为空，先核对绑定和[格连购买报价](../../tools/extraction/src/extraction/source/catalog/purchases/glenns-quotes.ts)，不要手改生成文件。

## 查询与补采

网站同源前缀为 `/api/market/v1/{server}`。区服使用 [GameServer](../../packages/schema/src/common/game-servers.ts)，字段见[公开类型](../../packages/schema/src/market/index.ts)，参数约束见[请求校验](src/request.ts)。

| 方法 | 路径                           | 用途                                                                             |
| ---- | ------------------------------ | -------------------------------------------------------------------------------- |
| GET  | `/crops`                       | 菜市汇总与当期作物候选                                                           |
| GET  | `/shop`                        | 家具和服饰汇总，各自有独立的版本                                                 |
| GET  | `/{category}/{itemId}/offers`  | 单品的全部报价。可传 `onlyWithCode=true`，先筛选星空码，再按 UID 选优去重。      |
| POST | `/{category}/{itemId}/refresh` | 同源空正文，立即补采单品。返回单品更新时间与匿名汇总 `item`，无报价时为 `null`。 |

`category` 可取 `crops`、`furniture`、`clothing`，物品使用图鉴 ID。明细和补采均需通过查询参数传入对应品类的 `version`。补采只更新该物品，已打开的报价列表按需重读明细。收到 `409` 时丢弃旧结果，绕过缓存重读一次汇总。收到 `429` 时遵守 `Retry-After`。补采返回 `503` 时重读汇总，保留仍有效的本轮报价。

- `fresh` 和 `delayed` 均可读取明细，只有 `canRefresh` 为真时才允许补采。登录失效或上游限流期间，已采集的报价仍可查看，无法及时获知玩家撤回或修改。菜市缺少本轮作物字典且无有效报价时返回 `pending`，暂停采集且无有效行情或商店没有本轮数据时返回 `unavailable`，未启用的区服返回 `unsupported`。
- 在今日菜市或报价弹窗中手动刷新单品。进入物品详情、打开报价弹窗或选中作物时，若本轮还没有该物品的报价，网站通过 `automatic=true` 请求补采。商店弹窗打开时，即使分类已有分享，本轮未单查也会补采一次。列表和详情只在单查后显示人数。服务端在入队前和执行时核对报价与单查时间。只允许查询当期作物和已映射的格连每日刷新物品。
- 同服同版的同一物品合并并发请求。单品冷却 30 秒，自动补采遇到空结果时等待 2 分钟。每个账号每分钟最多补采 6 次，其中自动补采最多 4 次。常规采集在区服之间释放账号，手动请求优先于等待中的自动补采。
- 常规采集与单品补采都在[当前批次](../../GLOSSARY.md#交易与价格)内合并。再次查到同一物品的同一 UID 时，用新报价、昵称和星空码更新记录，包括清除已取消的星空码。未查到时保留原记录，明确失效时移除对应发布。分享人数和最高价的口径见[游戏机制与业务依据](../../docs/game-mechanics.md#好星友市集)。
- 汇总的 `updatedAt` 是最近一次常规采集时间，`items` 反映本批累计结果。`checkedAt[itemId]` 保存最近一次单品补采时间。补采响应单独返回实际的 `checkedAt`，未单查时为 `null`。单品响应的 `updatedAt` 取常规采集和补采中较新的时间，`lastSeenAt` 表示该条分享最后一次被采集到的时间。
- 汇总和明细共用本轮截止时间 `endsAt`。已知星空码单独提前到期时按较早时间隐藏。换批或到期后清除对应区服和品类的汇总与加密明细。
- 仅在边缘短暂缓存匿名汇总，浏览器每次重读都需重新校验，避免补采后跨页复用旧人数。禁止将发布者信息、访问凭据和原始响应写入 URL、日志、监控或静态资源。

## 维护账号

在根目录运行 `vp run market:account`，先选本地或生产，再查看配置状态、添加或更新、验证区服、停用账号。使用已获许可的专用账号，在官方站登录后输入单行 Cookie 请求头的值，省略 `Cookie:` 前缀。输入不回显，写入前会先核对可用角色。不要将 Cookie 作为命令行参数、写入根目录 `.env` 或发送到聊天和 PR。

| 密钥            | 内容                                                                                                       |
| --------------- | ---------------------------------------------------------------------------------------------------------- |
| `MARKET_KEY`    | 会话与短期报价明细的加密密钥。工具首次添加账号时自动生成，手动配置时使用 32 个随机字节的标准 Base64 编码。 |
| `MARKET_CN`     | 国服专用账号的 Cookie，覆盖 `cn`。                                                                         |
| `MARKET_GLOBAL` | 国际服专用账号的 Cookie，轮查 `asia`、`tw-hk-mo`、`europe`、`america`。                                    |

生产凭据保存在市集 Worker 的 [Secrets](https://developers.cloudflare.com/workers/configuration/secrets/)。命令行工具读取根目录 `.env` 的 `CLOUDFLARE_ACCOUNT_ID`，使用有权限的 Wrangler 登录或 `CLOUDFLARE_API_TOKEN`。确认目标账户与 Worker 后才会发布变更。生产密钥不可回读，验证区服时只验证当次输入的 Cookie。也可在 Cloudflare 控制台直接维护这三个值。

- **角色和权限**　有角色的区服自动启用报价明细、联系方式和补采。缺账号或缺角色的区服返回 `unsupported`。每轮会重新检查角色，新增角色无需改配置。
- **登录失效**　正常响应下保存会话更新。活动会话失效时尝试一次角色登录并复核。主登录失效或持续拒绝时暂停该账号。重新登录官方站，更新对应的 Cookie。下一轮调度识别凭据变化后清理旧会话、样本和暂停状态。仅重复输入相同的有效字段不会重置状态。
- **停用与轮换**　停用会删除对应账号的密钥，下一轮调度清理旧数据。需要立即撤回匿名汇总时同时清除网站相关缓存。更换 `MARKET_KEY` 会重置两个账号，请在轮换前确认初始 Cookie 仍然可用。
- **换轮等待**　空菜市按 30、60、120 秒间隔追加最多三次采集，复用到期清理闹钟，仅查询对应区服的作物。前端等待时按 8、15、30 秒间隔重读汇总，之后每 30 秒重读。GET 请求遇到临时网络错误或 502、503、504 时，在预算内重试一次，尊重 Retry-After。

## 采集监控

在 Cloudflare 的 Workers & Pages 中选择 `loomix-market`。通过 [Cron Events](https://developers.cloudflare.com/workers/configuration/cron-triggers/#view-past-events) 核对调度是否触发，通过 [Workers Logs](https://developers.cloudflare.com/workers/observability/logs/workers-logs/) 搜索 `market.collection` 核对实际采集结果。Cron 执行成功时账号也可能已暂停。

每个已配置账号每个调度时段记录一条[采集汇总](src/collector.ts)。按 `account` 区分 `cn` 和 `global`，用 `scheduledAt` 对齐调度时间。`durationMs` 为采集耗时，`servers` 为计划区服数。`succeeded`、`failed`、`skipped` 按区服和品类计数。成功写入空样本也算采集成功，样本量另查「市集更新」。单品补采和换轮重试不产生调度汇总。

| 状态                | 排查方式                                                                                                                      |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `success`           | 采集完成。若连续两轮没有新样本，核对「市集更新」中的映射遗漏和样本数。                                                        |
| `partial`、`failed` | 部分异常或全部失败。结合 `reason`、「市集采集异常」和「市集请求异常」定位区服和品类。`no_role` 时检查对应区服是否已创建角色。 |
| `paused`            | 主登录失效。按[维护账号](#维护账号)更新对应 Cookie。                                                                          |
| `backoff`           | 上游限流，等待自动退避结束。                                                                                                  |

### 邮件告警

上线并确认有汇总日志后，在 [Alerts → Monitors](https://developers.cloudflare.com/notifications/monitors/) 为每个已启用账号分别创建 Threshold 监控。选择账户范围、Custom SQL、默认执行间隔和 Email 收件人。以下停采查询使用 Manual 时间范围，替换账户 ID，国际服把消息中的 `cn` 换成 `global`。

```sql
SELECT COUNT(*) AS value
FROM logs.workersLogs
WHERE accountTag = '<ACCOUNT_TAG>'
  AND timestamp >= NOW() - INTERVAL '20' MINUTE
  AND scriptName = 'loomix-market'
  AND message LIKE '%market.collection cn %'
```

| 监控     | 时间窗口 | 最后一行的过滤条件                                                                                    | 阈值   |
| -------- | -------- | ----------------------------------------------------------------------------------------------------- | ------ |
| 停止上报 | 20 分钟  | 保持示例                                                                                              | `< 1`  |
| 登录失效 | 15 分钟  | `AND message LIKE '%market.collection cn paused%'`                                                    | `>= 1` |
| 采集异常 | 20 分钟  | `AND (message LIKE '%market.collection cn partial%' OR message LIKE '%market.collection cn failed%')` | `>= 3` |

保存前用预览确认正常时停采查询有计数，临时换成不存在的账号时返回一行数值 0。无返回行或查询失败不会触发零值告警。阈值统计窗口内的日志量，不能保证连续失败。停用账号前关闭对应监控。若停止上报但 Cron 正常，先检查账号配置、日志采样和账户日志额度。
