import { gameServers, serverIds, type GameServer } from "@loomix/schema/game-servers";
import { marketCategories, marketInterval, type MarketCategory } from "@loomix/schema/market";
import { marketCatalog, type MarketCatalog } from "./catalog.ts";
import { marketQuery, type RefreshQuery } from "./request.ts";
import { serveMarket } from "./serve.ts";
import {
  collect,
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

// 仅演示数据按区服模拟常规换批，真实行情始终以上游返回的截止时间为准。
function demoBatchEnd(server: GameServer, category: MarketCategory, now: number) {
  const offset = gameServers[server].utcOffset * 3_600_000;
  const local = new Date(now + offset);
  const hours = category === "crops" ? [12, 20] : [6];
  const next = hours.find((hour) => hour > local.getUTCHours()) ?? hours[0] + 24;
  return (local.setUTCHours(next, 0, 0, 0) - offset) / 1000;
}

export function demoCollection(server: GameServer, category: MarketCategory, now: number) {
  const slot = Math.floor(now / marketInterval);
  const batchEnd = demoBatchEnd(server, category, now);
  const offset = serverIds.indexOf(server);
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
      list.entries.push({
        stale_period: false,
        batch_id: batchEnd,
        publish_id: "test-" + number,
        item: {
          item_id: goods ? goods.goodsIds[i % goods.goodsIds.length] : id,
          price: goods ? price : price - (i === 8 ? 9 : i),
          category_l1: category === "crops" ? 0 : category === "clothing" ? 5 : 4,
          category_l2: goods ? 1 : 0,
        },
        publisher: {
          uid: `DEMO-${offset}-${number}`,
          nickname: `Demo ${number}`,
          region_name: regions[server],
        },
        visit_code: (i + (id === 120054 ? 1 : 0)) % 3 ? `DEMO-${number}` : "",
      });
    }
  }
  const result = collect(
    server,
    category,
    [list],
    catalog,
    slot * marketInterval,
    category === "crops" ? [...items] : null,
  );
  result.snapshot.board.version = `demo-${server}-${category}-${slot}`;
  return result;
}

export function demoItem(q: RefreshQuery, index: MarketCatalog): OfferChanges {
  const { itemId, category, server } = q;
  const goodsId = index.byItem.get(itemId)?.goodsIds[0] ?? null;
  const seed = Math.floor(Date.now() / 30000) % 10;
  const lastSeenAt = new Date().toISOString();
  const candidates = Array.from({ length: category === "crops" ? 10 : 4 }, (_, i) => ({
    itemId,
    goodsId,
    lastSeenAt,
    publishId: `demo-${itemId}-${i}`,
    categoryL2Id: null,
    uid: ["DEMO", server, itemId, i].join("-"),
    nickname: "Demo " + (i + 101),
    price: category === "crops" ? (cropPrices.get(itemId) ?? 18) - (seed % 3) - i : 80 + seed + i,
    visitCode: i === 0 && itemId !== 120054 ? null : "DEMO-" + (i + 101),
    visitCodeExpiresAt: null,
  }));
  return { candidates, invalidated: [] };
}

// 预览无持久化、无账号、无网络访问。用固定版本让翻页和切服可重复验证。
export async function demoResponse(req: Request) {
  const q = marketQuery(req);
  if (q instanceof Response) return q;
  const now = Date.now();
  const pages = new Map<MarketCategory, Collection>(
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
  const response = await serveMarket(
    q,
    {
      supported: true,
      available: () => true,
      catalog: { ...catalog, byItem },
      snapshot: (c) => pages.get(c)?.snapshot,
      categories: () => null,
      candidates: async (c) => pages.get(c)?.candidates ?? [],
      refresh: async (query) => {
        const page = pages.get(query.category)!;
        // PR 预览没有存储，使用同一份样本以保证补采后重新打开和翻页时一致。
        page.snapshot.board.checkedAt[query.itemId] = new Date(now).toISOString();
        return undefined;
      },
    },
    now,
  );
  response.headers.set("X-Loomix-Sample", "demo");
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
