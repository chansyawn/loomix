# 好星友市集

市集 Worker 按维护账号采集，只保存每服每品类最近一次可用的样本。网站通过内部绑定查询，访客请求不会直接访问活动接口。口径见[游戏机制与业务依据](../../docs/game-mechanics.md#好星友市集)，首次上线见[CI/CD 与部署](../../DEPLOYMENT.md#市集发布)。

## 本地联调

在根目录按[贡献指南](../../CONTRIBUTING.md#环境配置)选择资料来源。网站默认用无状态演示数据，适合检查布局和翻页。要检查两个账号的调度、存储、补查合并与过期，在根目录 `.env` 设置 `LOOMIX_DEV_MARKET=worker`，分终端运行以下命令。

```sh
vp run market#dev
vp run dev
```

市集端使用虚构发布者，不需要账号。首次启动或样例到期后，在本机触发一次调度。

```sh
curl 'http://127.0.0.1:8787/cdn-cgi/local/scheduled?format=json&cron=*/5+*+*+*+*'
curl 'http://127.0.0.1:3250/api/market/v1/asia/crops'
```

网站端口以终端输出为准。一个时段只处理一次。停止调度后等待下一次五分钟边界可检查旧版明细拒绝访问。恢复独立演示时把开发模式改回 `demo` 并重启网站。两种演示都不会到上游补货。

运行 `vp run market#test` 验证采集、会话和 API。用 `vp run market#build:local` 或 `vp run market#build` 分别检查本地或已发布资料的映射并执行 Wrangler 部署预演。构建依赖与网站相同的资源绑定。若商品 ID 冲突或映射为空，先核对绑定和[格连购买报价](../../tools/extraction/src/extraction/source/catalog/purchases/glenns-quotes.ts)，不要手改生成文件。

## 查询

通过网站同源前缀 `/api/market/v1/{server}` 访问。区服使用 [GameServer](../../packages/schema/src/common/game-servers.ts)，价格和可见状态见[公开类型](../../packages/schema/src/market/index.ts)，参数约束见[请求校验](src/request.ts)。

| 方法 | 路径                          | 用途                                                             |
| ---- | ----------------------------- | ---------------------------------------------------------------- |
| GET  | `/crops`                      | 菜市样本与当期作物候选                                           |
| GET  | `/shop`                       | 家具和服饰汇总，各自有独立的版本                                 |
| GET  | `/crops/offers`               | 分组明细，每页 20 条。可传 `itemId`、`priceOrder`（默认 `desc`） |
| GET  | `/{category}/{itemId}/offers` | 单品报价，每页最多 3 位发布者                                    |
| POST | `/{category}/{itemId}/lookup` | 同源空正文，仅为家具和服饰登记下轮补查                           |

明细和补查通过查询参数传入该品类的 `version`，可加 `onlyWithCode=true`。物品使用图鉴 ID。明细的 `page` 从 1 开始，按 `hasMore` 翻页。收到 `409` 丢弃旧页并绕过缓存重读一次汇总，仍有冲突就停止。收到 `429` 遵守 `Retry-After`。登记返回 `202` 只表示已接受或合并请求。

只允许缓存匿名汇总。联系方式以 `contactUntil` 和已知的单码期限中较早者为准，失效后清除。禁止将发布者信息、访问凭据和原始响应写入 URL、日志、监控或静态资源。

## 维护账号

在独立的 `loomix-market` Worker 上维护 [Secrets](https://developers.cloudflare.com/workers/configuration/secrets/)。不要将生产凭据写入仓库、开发环境文件、命令行参数或 PR。初始登录由维护者在官方站完成。使用专用账号，国际服会串行切换已绑定角色。

- `MARKET_KEY` 使用密码管理器生成的 32 个随机字节的标准 Base64 编码，用于加密短期候选和会话。密钥轮换时一起更新两个账号的修订号并重新初始化会话。
- `MARKET_CN` 与 `MARKET_GLOBAL` 各保存一份单行 JSON。初次验证可只开一个区服，按授权范围启用明细和补查。没有对应账号配置时该来源返回 `unsupported`。

国际服单区验证的示意值如下。把占位符替换为允许使用的 Cookie 请求头内容，省略 `Cookie:` 前缀。只在 Cloudflare 的保密输入中填写实际值。

```json
{
  "revision": "r1",
  "cookie": "<获准的初始会话>",
  "servers": ["asia"],
  "contacts": false,
  "lookup": false
}
```

`servers` 省略时启用账号所属的全部区服。国服为 `cn`，国际服为 `asia`、`europe`、`america`、`tw-hk-mo`。`contacts` 和 `lookup` 可用布尔值或允许的区服数组，默认关闭。只有允许展示联系方式的区服可补查。需要手动配置时，进入 `apps/market` 运行 `vp exec wrangler secret put MARKET_CN` 等交互命令，先核实目标账号和 Worker。每次更新都会影响运行中的服务。

- **登录异常**　活动会话失效时仅尝试一次正常角色登录和复核。主会话失效或持续拒绝时会暂停整个账号。重新登录后把对应 Secret 中的 `cookie` 与新 `revision` 一次更新，下一轮自动清理旧状态。没有固定的免维护周期。缺少角色只影响该服。
- **紧急停用**　关闭对应的 `lookup`、`contacts` 或将 `servers` 设为空数组。更新修订号可一并清除旧会话和样本。需要立即撤回匿名汇总时同时清除网站相关路径的缓存。恢复持久化备份后重新初始化账号并更换修订号。
- **监测**　在 Workers 日志中按账号或区服关注「市集账号需要重新登录」「市集采集异常」，按品类核查「市集更新」中的时间、样本数与映射遗漏。另从网站汇总检查最后成功时间，连续两轮没有新样本时核对 Cron、角色和可用额度。遇到限流先停补查并降低调度频率，调整时保持 [Cron 配置](wrangler.jsonc) 与[周期常量](../../packages/schema/src/market/index.ts)一致。
