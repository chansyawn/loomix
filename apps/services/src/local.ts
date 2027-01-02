import { fetchLocalAdmin } from "./admin/local.ts";
import { collectMarket } from "./market/service.ts";

export { Market, MarketAccount } from "./index.ts";

export default { fetch: fetchLocalAdmin, scheduled: collectMarket };
