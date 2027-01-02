# 好星友市集

`loomix-services` 在[同一个 Worker](src/index.ts) 中运行市集采集和[管理后台](admin/README.md)。网站通过 Service Binding 调用 `Market` 入口，只能查询和补采报价。后台经 Cloudflare Access 验证后直接管理账号池。

国服、国际服各用一个 Durable Object 管理多个账号，每五分钟按区服和品类采集一轮。访客可以查看样本、刷新指定物品，不能指定上游地址、角色或商品 ID。口径见[游戏机制与业务依据](../../docs/game-mechanics.md#好星友市集)，首次上线见[CI/CD 与部署](../../DEPLOYMENT.md#服务端发布)。

## 本地联调

按[贡献指南](../../CONTRIBUTING.md#环境配置)准备根目录 `.env`。显式设置 `LOOMIX_DEV_MARKET`，然后在根目录运行 `vp run dev`。网站通过本地绑定访问服务端。服务端启动时采集一次，之后每五分钟触发一次。

| 模式   | 数据与配置                                                                             |
| ------ | -------------------------------------------------------------------------------------- |
| `demo` | 生成五服的虚构报价，无需账号，重启后重置。可通过响应头 `X-Loomix-Sample: demo` 确认。  |
| `live` | 访问官方服务。启动前配置本地加密密钥，启动后在后台添加专用测试账号。没有账号时不采集。 |

首次使用 `live` 时，在根目录执行以下命令生成本地密钥。已有 `apps/services/.dev.vars` 时保留原密钥。

```sh
(umask 077 && set -C && printf 'MARKET_KEY=%s\n' "$(openssl rand -base64 32)" > apps/services/.dev.vars)
```

打开[本地后台](http://localhost:3251/market)管理账号。密钥仅放在该文件中，账号和报价由本地 Durable Object 持久化在 `apps/services/.wrangler/state/live`，不要提交或分享。更改开发模式或密钥后重启服务，维护账号无需重启。

同一测试账号只开一个联调进程，避免多个进程同时切换角色。请勿使用生产账号或向外网开放联调服务。PR 预览只使用独立的虚构样本。需要在云端完整验收时使用 [Staging](../../DEPLOYMENT.md#staging-联调)，同一测试账号与本地轮流启用。

运行 `vp run services#test` 验证采集、会话、接口和后台授权。启动 `demo` 并完成首轮采集后，在另一终端运行 `vp run services#smoke`，通过本地 HTTP 验证调度、网站绑定和后台账号列表、补采及重读。该命令拒绝在 `live` 模式运行。

用 `vp run services#build:local` 或 `vp run services#build` 分别检查本地或已发布资料的映射，构建后台页面并执行 Wrangler 部署预演。[市集索引](../../tools/resources/src/market-index.ts)使用与网站相同的资源绑定。若商品 ID 冲突或映射为空，先核对绑定和[格连购买报价](../../tools/extraction/src/extraction/source/catalog/purchases/glenns-quotes.ts)，不要手改生成文件。

## 查询与补采

网站同源前缀为 `/api/market/v1/{server}`。区服使用 [GameServer](../../packages/schema/src/common/game-servers.ts)，字段见[公开类型](../../packages/schema/src/market/index.ts)，参数约束见[请求校验](../../packages/schema/src/market/request.ts)。

| 方法 | 路径                           | 用途                                                                             |
| ---- | ------------------------------ | -------------------------------------------------------------------------------- |
| GET  | `/crops`                       | 菜市汇总与当期作物候选                                                           |
| GET  | `/shop`                        | 家具和服饰汇总，各自有独立的版本                                                 |
| GET  | `/{category}/{itemId}/offers`  | 单品的全部报价。可传 `onlyWithCode=true`，先筛选星空码，再按 UID 选优去重。      |
| POST | `/{category}/{itemId}/refresh` | 同源空正文，立即补采单品。返回单品更新时间与匿名汇总 `item`，无报价时为 `null`。 |

`category` 可取 `crops`、`furniture`、`clothing`，物品使用图鉴 ID。明细和补采均需通过查询参数传入对应品类的 `version`。补采只更新该物品，已打开的报价列表按需重读明细。收到 `409` 时丢弃旧结果，绕过缓存重读一次汇总。收到 `429` 时按 `X-Loomix-Limit-Scope` 指定的 IP（`ip`）、平台（`platform`）或单品（`item`）范围遵守 `Retry-After`。补采返回 `503` 时重读汇总，保留仍有效的本轮报价。

- `fresh` 和 `delayed` 均可读取明细，只有 `canRefresh` 为真时才允许补采。登录失效或上游限流期间，已采集的报价仍可查看，无法及时获知玩家撤回或修改。菜市缺少本轮作物字典且无有效报价时返回 `pending`，暂停采集且无有效行情或商店没有本轮数据时返回 `unavailable`，未启用的区服返回 `unsupported`。
- 在今日菜市或报价弹窗中手动刷新单品。进入物品详情、打开报价弹窗或选中作物时，若本轮还没有该物品的报价，网站通过 `automatic=true` 请求补采。商店弹窗打开时，即使分类已有分享，本轮未单查也会补采一次。列表和详情只在单查后显示人数。服务端在入队前和执行时核对报价与单查时间。只允许查询当期作物和已映射的格连每日刷新物品。
- 同服同版的同一物品合并并发请求。每个账号最多容纳 8 个不同的补采任务，排队最多 12 秒，补采总预算 30 秒，接管沿用剩余预算。常规采集在区服之间释放账号，手动请求优先于等待中的自动补采。队列繁忙只影响当前单品，3 秒后可重试。
- 单品成功后冷却 30 秒，自动补采遇到空结果时等待 2 分钟。每个平台按开始时间在 60 秒内最多补采 6 次，其中自动最多 4 次。自动额度用完时复用现有报价，保持真实的 `checkedAt`。网站网关另按 IP 分别限制明细和补采，见[绑定配置](../website/wrangler.jsonc)。
- 常规采集与单品补采都在[当前批次](../../GLOSSARY.md#交易与价格)内合并。同一物品的同一 UID 重新发布时替换旧记录。同一发布只采到部分商品时，其他商品保留原价和原采集时间，已取消或更换的星空码不沿用。未查到时保留原记录，明确失效时移除对应商品。分享人数和最高价的口径见[游戏机制与业务依据](../../docs/game-mechanics.md#好星友市集)。
- 汇总的 `updatedAt` 是最近一次常规采集时间，`items` 反映本批累计结果。`checkedAt[itemId]` 保存最近一次单品补采时间。补采响应单独返回实际的 `checkedAt`，未单查时为 `null`。单品响应的 `updatedAt` 取常规采集和补采中较新的时间，`lastSeenAt` 表示该条分享最后一次被采集到的时间。
- 报价明细含 UID、昵称和星空码，在 Durable Object 的 SQLite 中按物品分块保存为明文 JSON。汇总和明细共用本轮截止时间 `endsAt`，换批或到期后一起清除。已知星空码单独提前到期时按较早时间隐藏。
- 仅在边缘短暂缓存匿名汇总，浏览器每次重读都需重新校验，避免补采后跨页复用旧人数。禁止将发布者信息、访问凭据和原始响应写入 URL、日志、监控或静态资源。

## 维护账号

在[管理后台](https://admin.loomix.fun/market)按平台添加已获许可的专用账号。填写便于识别的备注，粘贴官方站登录请求中 Cookie 的单行值，省略 `Cookie:` 前缀。后台只回传备注、状态、可用和负责的区服及时间。验证失败时不会用新凭据覆盖原会话。

- **分配区服**　优先安排可选账号少的区服，再按已分配的区服数和添加顺序选主账号。国服一主多备，国际服按实际角色分摊。每个账号内串行切服，账号间可以并行。常规采集后每轮最多复查一个账号，优先检查超过一天未验证且处于启用、未暂停状态的账号。新增角色后可手动「验证」立即识别。验证时间表示最近一次检查当前凭据的时间。
- **登录失效**　活动会话失效时先尝试一次角色登录并复核。主登录失效时暂停该账号，备用账号接管未完成的采集和补采。重新登录官方站，在「编辑账号」中更新 Cookie。没有备用账号时，已采集的报价保留至本轮结束。未知业务错误及 HTTP 403 等待下一轮重试。上游限流时整个平台暂停请求，退避至少十分钟。
- **停用与删除**　停用保留密文，重新启用时验证会话。删除同时移除会话。某服失去最后一个启用的授权来源时立即清除该服报价，边缘匿名汇总可能短暂缓存。换 Cookie、接管和更新代码保留仍有授权的当期数据和共享冷却。
- **凭据存储**　仅对允许保存的 Cookie 字段使用 `MARKET_KEY` 和 AES-GCM 加密，密文绑定到所属平台和账号。备注、区服、角色查重摘要和运行状态保持明文，备注中不要填写凭据。
- **密钥更换**　更换有效密钥不影响本轮报价。下次使用旧 Cookie 时，解密失败的账号会暂停，原密文保留。误换时恢复原密钥并在后台点击「验证」。若原密钥已丢失，在「编辑账号」中重新录入 Cookie。
- **换轮等待**　空菜市按 30、60、120 秒间隔追加最多三次采集，复用到期清理闹钟，仅查询对应区服的作物。前端等待时按 8、15、30 秒间隔重读汇总，之后每 30 秒重读。GET 请求遇到临时网络错误或 502、503、504 时，在预算内重试一次，尊重 Retry-After。

## 采集监控

在 Cloudflare 的 Workers & Pages 中选择 `loomix-services`，预发布联调选择 `loomix-services-staging`。通过 [Cron Events](https://developers.cloudflare.com/workers/configuration/cron-triggers/#view-past-events) 核对调度是否触发，通过 [Workers Logs](https://developers.cloudflare.com/workers/observability/logs/workers-logs/) 搜索 `market.collection` 核对实际采集结果。Cron 执行成功时账号也可能已暂停。

每个有启用账号的平台在每个调度时段记录一条[采集汇总](src/market/collector.ts)。按 `platform` 区分 `cn` 和 `global`，用 `scheduledAt` 对齐调度时间。`durationMs` 为采集耗时，`servers` 为平台区服总数。`supported` 和 `assigned` 分别统计启用账号授权的区服数和已有负责人的区服数。`unassigned` 列出仍有授权却没有可用账号的区服。`succeeded`、`failed`、`skipped` 按区服和品类计数。成功写入空样本也算采集成功，样本量另查「市集更新」。单品补采和换轮重试不产生调度汇总。搜索 `market.account cn paused` 或 `market.account global paused` 可发现单个账号失效，`market.failover` 记录接管。即使本轮接管成功，也应更新失效账号。

角色消失导致某服失去最后一个启用的授权来源时会记录 `market.coverage cn lost` 或 `market.coverage global lost`，主动停用或删除账号除外。搜索 `market.refresh` 可查单品补采结果和排队时间 `waitMs`，`reuse` 和 `automatic_limit` 均表示复用已有快照。

| 状态                | 排查方式                                                                                                                      |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `success`           | 采集完成。若连续两轮没有新样本，核对「市集更新」中的映射遗漏和样本数。                                                        |
| `partial`、`failed` | 部分异常或全部失败。结合 `reason`、「市集采集异常」和「市集请求异常」定位区服和品类。`no_role` 时检查对应区服是否已创建角色。 |
| `paused`            | 主登录失效。按[维护账号](#维护账号)更新对应 Cookie。                                                                          |
| `backoff`           | 上游限流，等待自动退避结束。                                                                                                  |

### 邮件告警

上线并确认有汇总日志后，在 [Alerts → Monitors](https://developers.cloudflare.com/notifications/monitors/) 为每个已启用平台分别创建 Threshold 监控。选择账户范围、Custom SQL、默认执行间隔和 Email 收件人。以下停采查询使用 Manual 时间范围，替换账户 ID，国际服把消息中的 `cn` 换成 `global`。

```sql
SELECT COUNT(*) AS value
FROM logs.workersLogs
WHERE accountTag = '<ACCOUNT_TAG>'
  AND timestamp >= NOW() - INTERVAL '20' MINUTE
  AND scriptName = 'loomix-services'
  AND message LIKE '%market.collection cn %'
```

| 监控     | 时间窗口 | 最后一行的过滤条件                                                                                    | 阈值   |
| -------- | -------- | ----------------------------------------------------------------------------------------------------- | ------ |
| 停止上报 | 20 分钟  | 保持示例                                                                                              | `< 1`  |
| 登录失效 | 15 分钟  | `AND (message LIKE '%market.account cn paused%' OR message LIKE '%market.collection cn paused%')`     | `>= 1` |
| 采集异常 | 20 分钟  | `AND (message LIKE '%market.collection cn partial%' OR message LIKE '%market.collection cn failed%')` | `>= 3` |
| 失去授权 | 15 分钟  | `AND message LIKE '%market.coverage cn lost%'`                                                        | `>= 1` |
| 持续退避 | 20 分钟  | `AND message LIKE '%market.collection cn backoff%'`                                                   | `>= 3` |

保存前用预览确认正常时停采查询有计数，临时换成不存在的平台时返回一行数值 0。无返回行或查询失败不会触发零值告警。阈值统计窗口内的日志量，不能保证连续失败。停用整个平台前关闭对应监控。若停止上报但 Cron 正常，先检查账号配置、日志采样和账户日志额度。
