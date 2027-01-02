import { WorkerEntrypoint } from "cloudflare:workers";
import { fetchAdmin } from "./admin/index.ts";
import { collectMarket, fetchMarket, type MarketEnv } from "./market/service.ts";

export { MarketAccount } from "./market/account-object.ts";

// 网站只绑定报价入口。公网请求始终经过后台的 Access 校验。
export class Market extends WorkerEntrypoint<MarketEnv> {
  fetch(request: Request) {
    return fetchMarket(request, this.env);
  }
}

export default { fetch: fetchAdmin, scheduled: collectMarket };
