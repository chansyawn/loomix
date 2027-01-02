# 好星友市集

`loomix-services` 在[同一个 Worker](src/index.ts) 中运行市集采集和[管理后台](admin/README.md)。网站通过 Service Binding 调用 `Market` 入口，只能查询和补采报价。后台经 Cloudflare Access 验证后直接管理账号池。

国服、国际服各用一个 Durable Object 管理多个账号。每 5 分钟检查各服需采集的品类。菜市从首次采到当批的调度时段起，首小时每 5 分钟逐种采集，之后与家具、服饰分类一样每逢整刻钟采集。缺少快照或上次采集失败的品类在下次调度补查，仍受账号状态和平台退避限制。没有到期品类时跳过该服的采集和角色切换。访客只能按区服和图鉴物品查看分享，不能指定上游地址、角色或商品 ID。口径见[游戏机制与业务依据](../../docs/game-mechanics.md#好星友市集)，发布和恢复见[CI/CD 与部署](../../DEPLOYMENT.md#服务端发布)。

## 本地联调

按[贡献指南](../../CONTRIBUTING.md#环境配置)准备根目录 `.env`。显式设置 `LOOMIX_DEV_MARKET`，然后在根目录运行 `vp run dev`。网站通过本地绑定访问服务端。服务端启动时采集一次，之后每五分钟触发一次。

| 模式   | 数据与配置                                                                             |
| ------ | -------------------------------------------------------------------------------------- |
| `demo` | 生成五服的虚构报价，无需账号，重启后重置。可通过响应头 `X-Loomix-Sample: demo` 确认。  |
| `live` | 访问官方服务。启动前配置本地加密密钥，启动后在后台添加专用测试账号。没有账号时不采集。 |

首次使用 `live` 时，用 `openssl rand -base64 32` 生成本地专用密钥，填入根目录 `.env` 的 `MARKET_COOKIE_KEY`。已有账号时保留原值，避免重新录入 Cookie。

打开[本地后台](http://localhost:3251/market)管理账号。账号和报价由本地 Durable Object 持久化在 `apps/services/.wrangler/state/live`，不要提交或分享。更改开发模式或密钥后重启服务，维护账号无需重启。

同一测试账号只开一个联调进程，避免多个进程同时切换角色。请勿使用生产账号或向外网开放联调服务。PR 预览只使用独立的虚构样本。需要在云端完整验收时使用 [Staging](../../DEPLOYMENT.md#staging-联调)，同一测试账号与本地轮流启用。

运行 `vp run services#test` 验证采集、会话、接口和后台授权。启动 `demo` 并完成首轮采集后，在另一终端运行 `vp run services#smoke`，通过本地 HTTP 验证调度、网站绑定和后台账号列表、补采及重读。该命令拒绝在 `live` 模式运行。

用 `vp run services#build:local` 或 `vp run services#build` 分别检查本地或已发布资料的映射，构建后台页面并执行 Wrangler 部署预演。[市集索引](../../tools/resources/src/market-index.ts)使用与网站相同的资源绑定。若商品 ID 冲突或映射为空，先核对绑定和[格连购买报价](../../tools/extraction/src/extraction/source/catalog/purchases/glenns-quotes.ts)，不要手改生成文件。

## 查询与补采

网站同源前缀为 `/api/market/v1/{server}`。区服使用 [GameServer](../../packages/schema/src/common/game-servers.ts)，字段见[公开类型](../../packages/schema/src/market/index.ts)，参数约束见[请求校验](../../packages/schema/src/market/request.ts)。

| 方法 | 路径                           | 用途                                                                                         |
| ---- | ------------------------------ | -------------------------------------------------------------------------------------------- |
| GET  | `/crops`                       | 菜市汇总与当期作物候选                                                                       |
| GET  | `/shop`                        | 家具和服饰汇总，各自有独立的版本                                                             |
| GET  | `/{category}/{itemId}/offers`  | 单品的全部报价。可传 `onlyWithCode=true`，先筛选星空码，再按 UID 选优去重。                  |
| POST | `/{category}/{itemId}/refresh` | 同源空正文，仅限家具和服饰。返回与 `offers` 相同的明细，另含 `checkedAt` 和单品汇总 `item`。 |

`category` 可取 `crops`、`furniture`、`clothing`，物品使用图鉴 ID。明细和补采均需通过查询参数传入对应品类的 `version`。两个接口均可传 `onlyWithCode=true`，仅筛选明细，不改变汇总。补采成功后直接使用返回的明细。无分享时 `item` 为 `null`，`offers` 为空数组。收到 `409` 时丢弃旧结果，绕过缓存重读一次汇总。收到 `429` 时按 `X-Loomix-Limit-Scope` 指定的 IP（`ip`）、平台（`platform`）或单品（`item`）范围遵守 `Retry-After`。补采返回 `503` 时重读汇总，保留仍有效的本轮报价。

- `fresh` 和 `delayed` 均可读取明细，商店只有在 `canRefresh` 为真时才允许补采。登录失效或上游限流期间，已采集的报价仍可查看，无法及时获知玩家撤回或修改。等待本轮商店数据或菜市既无当期作物字典也无报价时返回 `pending`，暂停采集且无有效行情时返回 `unavailable`，未启用的区服返回 `unsupported`。
- 菜市只读。浏览图鉴、商店列表、物品详情或切换筛选均不触发上游查询。打开格连每日刷新物品的分享弹窗时先展示已有分享。最近 30 分钟内采到至少 5 位不同玩家的有效带码分享时跳过单查，`enoughCodesUntil` 表示该条件的有效截止时间。单查失败时保留有效报价，不能据此判定无人分享。
- 分类采集保留全部等级的分享。单查只请求三级商店商品列表，不搜索商品名称，也不回退到低等级。构建索引时核对每件物品在同一分类下恰好有一个三级商品 ID。
- 同服同批的同一物品单查成功后复用 15 分钟，包括空结果。并发请求按区服、品类、物品和版本合并。每个平台在滚动 60 秒内最多启动 8 次单查，国际服四服共享额度。网站网关另按 IP 分别限制明细和单查，见[绑定配置](../website/wrangler.jsonc)。
- 同一账号按入队顺序处理任务，常规采集在区服之间释放账号。每个账号最多容纳 8 个不同的单查任务，排队最多 12 秒，总预算 30 秒，接管沿用原额度和剩余预算。
- 常规采集与单品补采都在[当前批次](../../GLOSSARY.md#交易与价格)内合并。同一物品的同一 UID 重新发布时替换旧记录。同一发布只采到部分商品时，其他商品保留原价和原采集时间，已取消或更换的星空码不沿用。未查到时保留原记录，明确失效时移除对应商品。分享人数和最高价的口径见[游戏机制与业务依据](../../docs/game-mechanics.md#好星友市集)。
- 汇总的 `updatedAt` 是最近一次常规采集时间，`nextCollectionAt` 表示预计下次采集时间，包含换轮快速重试，换批以 `endsAt` 为准。`items` 反映本批累计结果。`checkedAt[itemId]` 保存最近一次单品补采时间。补采响应单独返回实际的 `checkedAt`，未单查时为 `null`。单品响应的 `updatedAt` 取常规采集和补采中较新的时间，`lastSeenAt` 表示该条分享最后一次被采集到的时间。
- 报价明细含 UID、昵称和星空码，在 Durable Object 的 SQLite 中按物品分块保存为明文 JSON。汇总和明细共用本轮截止时间 `endsAt`，换批或到期后一起清除。已知星空码单独提前到期时按较早时间隐藏。
- 仅在边缘短暂缓存匿名汇总，浏览器每次重读都需重新校验，避免补采后跨页复用旧人数。禁止将发布者信息、访问凭据和原始响应写入 URL、日志、监控或静态资源。

## 维护账号

在[管理后台](https://admin.loomix.fun/market)按平台添加已获许可的专用账号。填写便于识别的备注，粘贴官方站登录请求中 Cookie 的单行值，省略 `Cookie:` 前缀。后台只回传备注、状态、可用和负责的区服及时间。验证失败时不会用新凭据覆盖原会话。

- **分配区服**　优先安排可选账号少的区服，再按已分配的区服数和添加顺序选主账号。国服一主多备，国际服按实际角色分摊。每个账号内串行切服，账号间可以并行。常规采集后每轮最多复查一个账号，优先检查超过一天未验证且处于启用、未暂停状态的账号。新增角色后可手动「验证」立即识别。验证时间表示最近一次检查当前凭据的时间。
- **登录失效**　活动会话失效时先尝试一次角色登录并复核。主登录失效时暂停该账号，备用账号接管未完成的采集和补采。重新登录官方站，在「编辑账号」中更新 Cookie。没有备用账号时，已采集的报价保留至本轮结束。未知业务错误及 HTTP 403 等待下一轮重试。上游限流时整个平台暂停请求，退避至少十分钟。
- **停用与删除**　停用保留密文，重新启用时验证会话。删除同时移除会话。某服失去最后一个启用的授权来源时立即清除该服报价，边缘匿名汇总可能短暂缓存。换 Cookie、接管和更新代码保留仍有授权的当期数据和共享冷却。
- **凭据存储**　仅对允许保存的 Cookie 字段使用 `MARKET_COOKIE_KEY` 和 AES-GCM 加密，密文绑定到所属平台和账号。备注、区服、角色查重摘要和运行状态保持明文，备注中不要填写凭据。
- **密钥更换**　更换有效密钥不影响本轮报价。下次使用旧 Cookie 时，解密失败的账号会暂停，原密文保留。误换时恢复原密钥并在后台点击「验证」。若原密钥已丢失，在「编辑账号」中重新录入 Cookie。
- **换轮等待**　新批次首次采集没有有效报价时，即使已知作物名单，也按 30、60、120 秒间隔追加最多三次采集，仅查询对应区服的作物。首次拿到报价即停止，同批次不会重新启动。前端等待时按 8、15、30 秒间隔重读汇总，之后每 30 秒重读。GET 请求遇到临时网络错误或 502、503、504 时，在预算内重试一次，尊重 Retry-After。

## 采集监控

在 Cloudflare 的 Workers & Pages 中选择 `loomix-services`，预发布联调选择 `loomix-services-staging`。通过 [Cron Events](https://developers.cloudflare.com/workers/configuration/cron-triggers/#view-past-events) 核对调度是否触发，通过 [Workers Logs](https://developers.cloudflare.com/workers/observability/logs/workers-logs/) 搜索 `market.collection` 核对实际采集结果。Cron 执行成功时账号也可能已暂停。

每个有启用账号的平台在每个调度时段记录一条[采集汇总](src/market/collector.ts)。按 `platform` 区分 `cn` 和 `global`，用 `scheduledAt` 对齐调度时间。`durationMs` 为采集耗时，`servers` 为平台区服总数。`supported` 和 `assigned` 分别统计启用账号授权的区服数和已有负责人的区服数。`unassigned` 列出仍有授权却没有可用账号的区服。`succeeded`、`failed`、`skipped` 按区服和品类计数，`skipped` 包括本次未到采集时间的品类。成功写入空样本也算采集成功，样本量另查「市集更新」。单品补采和换轮重试不产生调度汇总。搜索 `market.account cn paused` 或 `market.account global paused` 可发现单个账号失效，`market.failover` 记录接管。即使本轮接管成功，也应更新失效账号。

角色消失导致某服失去最后一个启用的授权来源时会记录 `market.coverage cn lost` 或 `market.coverage global lost`，主动停用或删除账号除外。搜索 `market.refresh` 可查单品补采结果和排队时间 `waitMs`，命中有效单查结果时无需入队。按 `market.requests` 事件汇总 `count` 可核对实际发出的上游 HTTP 请求数，包含角色操作、查询和重试。按 `purpose` 区分账号验证（`roles`）、定时采集（`collection`）、商店单查（`refresh`）和菜市换轮重试（`retry`）。

| 状态                | 排查方式                                                                                                                      |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `success`           | 调度正常。全部品类未到期时可全部跳过。已执行采集却没有新样本时，核对「市集更新」中的映射遗漏和样本数。                        |
| `partial`、`failed` | 部分异常或全部失败。结合 `reason`、「市集采集异常」和「市集请求异常」定位区服和品类。`no_role` 时检查对应区服是否已创建角色。 |
| `paused`            | 主登录失效。按[维护账号](#维护账号)更新对应 Cookie。                                                                          |
| `backoff`           | 上游限流，等待自动退避结束。                                                                                                  |

### 邮件告警

正式账户最多可创建 5 条自定义监控。在 [Alerts → Monitors](https://developers.cloudflare.com/notifications/monitors/) 按异常类型各建一条 Threshold 监控，共用管理员邮箱。选择账户范围和 Custom SQL，使用自动时间范围，运行间隔和平均周期均设为表中的窗口，重复通知间隔为 1 小时。控制台会添加时间条件，SQL 中不要再指定 `timestamp`。

| 监控     | 窗口    | 任一平台在窗口内的触发条件                 |
| -------- | ------- | ------------------------------------------ |
| 停止上报 | 20 分钟 | 没有采集汇总                               |
| 登录失效 | 15 分钟 | 账号或采集汇总出现 `paused`                |
| 采集异常 | 20 分钟 | 汇总中 `partial` 和 `failed` 合计至少 3 次 |
| 失去授权 | 15 分钟 | 出现 `market.coverage` 的 `lost` 记录      |
| 持续退避 | 20 分钟 | 汇总中 `backoff` 至少 3 次                 |

所有监控的触发阈值为 `value >= 1`。单次触发的查询直接统计两平台匹配的日志总数。其余查询用 `CASE` 分平台计数，任一平台满足条件就返回 1。以下为停止上报的查询，使用时替换账户 ID。

```sql
SELECT CASE WHEN COUNT(*) = 0
  OR SUM(CASE WHEN message LIKE '%market.collection cn %' THEN 1 ELSE 0 END) < 1
  OR SUM(CASE WHEN message LIKE '%market.collection global %' THEN 1 ELSE 0 END) < 1
  THEN 1 ELSE 0 END AS value
FROM logs.workersLogs
WHERE accountTag = '<ACCOUNT_TAG>' AND scriptName = 'loomix-services'
```

两平台正常时应返回一行 0。将任一平台名替换为不存在的值，确认返回一行 1。无返回行或查询失败不会触发告警。停用整个平台前，先从停采条件中移除该平台。收到告警后在 Workers Logs 核对平台与时间，窗口内累计异常可能不连续。若停止上报但 Cron 正常，检查账号配置、日志采样和账户日志额度。
