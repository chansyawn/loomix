import { gameServers, type GameServer } from "@loomix/schema/game-servers";
import { marketCategories, type MarketCategory } from "@loomix/schema/market";
import { marketCatalog, type MarketCatalog } from "@loomix/schema/market/catalog";
import { marketQuery, type RefreshQuery } from "@loomix/schema/market/request";
import { serveMarket, type BoardStore } from "./serve.ts";
import {
  collect,
  collectionInterval,
  regions,
  type Collection,
  type OfferChanges,
  type SourceList,
} from "./snapshot.ts";

const cropPrices = new Map([
  [120027, 18],
  [120054, 32],
  [120152, 48],
]);
const catalog = marketCatalog({
  crops: [...cropPrices.keys()],
  goods: [
    [301325, 60618, "clothing"],
    [301425, 60618, "clothing"],
    [300301, 60274, "clothing"],
    [300901, 60270, "clothing"],
    [305009, 1489, "furniture"],
    [311302, 25050, "furniture"],
    [3053171, 1128, "furniture"],
    [3053176, 1149, "furniture"],
  ],
});

// 号段只用于区分演示区服。字符集取自国服、亚服市集样本，不用于校验真实数据。
const demoUidBase: Record<GameServer, number> = {
  cn: 190_000_000,
  asia: 890_000_000,
  "tw-hk-mo": 990_000_000,
  europe: 790_000_000,
  america: 690_000_000,
};
const codeAlphabet = "2346789ABCDEFGHIJKMNPQRTUVWXYZ";

function demoPublisher(server: GameServer, number: number, withCode: boolean) {
  // 用固定种子模拟不同发布者，常规采集和重复补采时保持同一人的联系方式稳定。
  const base = demoUidBase[server];
  let seed = base + number;
  function draw(size: number) {
    seed = (seed * 48_271) % 2_147_483_647;
    return seed % size;
  }
  return {
    uid: String(base + draw(10_000_000)),
    nickname: `Demo ${number}`,
    visitCode: withCode
      ? Array.from({ length: 8 }, () => codeAlphabet[draw(codeAlphabet.length)]).join("")
      : null,
  };
}

// 仅演示数据按区服模拟常规换批，真实行情始终以上游返回的截止时间为准。
function demoBatch(server: GameServer, category: MarketCategory, now: number) {
  const offset = gameServers[server].utcOffset * 3_600_000;
  const local = new Date(now + offset);
  const hours = category === "crops" ? [12, 20] : [6];
  const current = local.getUTCHours();
  const start = hours.findLast((hour) => hour <= current) ?? hours[hours.length - 1] - 24;
  const end = hours.find((hour) => hour > current) ?? hours[0] + 24;
  const midnight = local.setUTCHours(0, 0, 0, 0) - offset;
  return { start: midnight + start * 3_600_000, end: midnight + end * 3_600_000 };
}

export function demoCollection(server: GameServer, category: MarketCategory, now: number) {
  const { start, end } = demoBatch(server, category, now);
  const interval = collectionInterval(category, start, now);
  const slot = Math.floor(now / interval);
  const batchEnd = end / 1000;
  const items =
    category === "crops"
      ? catalog.crops
      : category === "clothing"
        ? [60618, 60274]
        : [1489, 1128, 1149, 25050];
  const list: SourceList = {
    cur_batch_id: batchEnd,
    cur_refresh_end_time: String(batchEnd),
    entries: [],
  };
  let seq = 0;
  for (const id of items) {
    const price = cropPrices.get(id) ?? 100;
    const goods = catalog.byItem.get(id);
    for (let i = 0; i < (category === "crops" ? 9 : id === 60618 ? 12 : 2); i++) {
      const number = ++seq;
      const withCode = (i + (id === 120054 ? 1 : 0)) % 3 !== 0;
      const { visitCode, ...publisher } = demoPublisher(server, number, withCode);
      list.entries.push({
        stale_period: false,
        batch_id: batchEnd,
        publish_id: "test-" + number,
        item: {
          item_id: goods ? goods.goodsIds[i % goods.goodsIds.length] : id,
          price: goods ? price : price - (i === 8 ? 9 : i),
          category_l1: category === "crops" ? 0 : category === "clothing" ? 5 : 4,
        },
        publisher: { ...publisher, region_name: regions[server] },
        visit_code: visitCode ?? "",
      });
    }
  }
  const result = collect(
    server,
    category,
    [list],
    catalog,
    slot * interval,
    category === "crops" ? [...items] : null,
  );
  result.snapshot.firstCollectedAt = start;
  result.snapshot.board.version = `demo-${server}-${category}-${slot}`;
  return result;
}

export function demoItem(q: RefreshQuery, index: MarketCatalog): OfferChanges {
  const { itemId, server } = q;
  const goodsId = index.byItem.get(itemId)?.goodsIds[0] ?? null;
  const seed = Math.floor(Date.now() / 30000) % 10;
  const lastSeenAt = new Date().toISOString();
  const candidates = Array.from({ length: 4 }, (_, i) => ({
    itemId,
    goodsId,
    lastSeenAt,
    publishId: `demo-${itemId}-${i}`,
    ...demoPublisher(server, i + 101, i !== 0),
    price: 80 + seed + i,
    visitCodeExpiresAt: null,
  }));
  return { candidates, invalidated: [] };
}

// 预览无持久化、无账号、无网络访问。
export async function demoResponse(req: Request) {
  const q = marketQuery(req);
  if (q instanceof Response) return q;
  const now = Date.now();
  const samples = new Map<MarketCategory, Collection>(
    marketCategories.map((c) => [c, demoCollection(q.server, c, now)]),
  );
  // 独立预览只内置有报价的商品，其他格连商品也应能体验空报价和补采。
  const byItem = new Map(catalog.byItem);
  if (
    (q.kind === "offers" || q.kind === "refresh") &&
    q.category !== "crops" &&
    !byItem.has(q.itemId) &&
    !catalog.crops.has(q.itemId)
  )
    byItem.set(q.itemId, { category: q.category, goodsIds: [] });
  const store: BoardStore = {
    supported: () => true,
    canRefresh: () => true,
    catalog: { ...catalog, byItem },
    snapshot: (c) => samples.get(c)?.snapshot,
    candidates: (c) => samples.get(c)?.candidates ?? [],
    refresh: async (query) => {
      const sample = samples.get(query.category)!;
      sample.snapshot.board.checkedAt[query.itemId] = new Date(now).toISOString();
      return undefined;
    },
  };
  const response = await serveMarket(q, store, now);
  response.headers.set("X-Loomix-Sample", "demo");
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
