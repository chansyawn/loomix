import { serverIds, type GameServer } from "@loomix/schema/game-servers";
import { marketCategories, marketInterval, type MarketCategory } from "@loomix/schema/market";
import { marketCatalog } from "./catalog.ts";
import { marketQuery } from "./request.ts";
import { serveMarket, addLookup, type Lookup } from "./serve.ts";
import { collect, regions, type Collection, type SourceList } from "./snapshot.ts";

const catalog = marketCatalog({
  crops: [120027, 120054, 120152],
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

export function demoCollection(server: GameServer, category: MarketCategory, now: number) {
  const slot = Math.floor(now / marketInterval);
  const offset = serverIds.indexOf(server);
  const items =
    category === "crops"
      ? catalog.crops
      : category === "clothing"
        ? [60618, 60274]
        : [1489, 1128, 1149, 25050];
  const list: SourceList = {
    cur_batch_id: slot,
    cur_refresh_end_time: String(Math.floor(((slot + 1) * marketInterval) / 1000)),
    entries: [],
  };
  let seq = 0;
  for (const id of items) {
    const price = id === 120027 ? 18 : id === 120054 ? 32 : id === 120152 ? 24 : 100;
    const goods = catalog.byItem.get(id);
    for (let i = 0; i < (category === "crops" ? 9 : id === 60618 ? 12 : 2); i++) {
      const number = ++seq;
      list.entries.push({
        stale_period: false,
        batch_id: slot,
        publish_id: "test-" + number,
        item: {
          item_id: goods ? goods.goodsIds[i % goods.goodsIds.length] : id,
          price: goods ? price : price - i + offset,
          category_l1: category === "crops" ? 0 : category === "clothing" ? 5 : 4,
          category_l2: goods ? 1 : 0,
        },
        publisher: {
          uid: `DEMO-${offset}-${number}`,
          nickname: `Demo ${number}`,
          region_name: regions[server],
        },
        visit_code: i % 3 ? `DEMO-${number}` : "",
      });
    }
  }
  const result = collect(
    server,
    category,
    [list],
    catalog,
    slot * marketInterval,
    true,
    category === "crops" ? [...items] : null,
  );
  result.snapshot.board.version = `demo-${server}-${category}-${slot}`;
  return result;
}

// 预览无持久化、无账号、无网络访问。用固定版本让翻页和切服可重复验证。
export async function demoResponse(req: Request) {
  const q = marketQuery(req);
  if (q instanceof Response) return q;
  const now = Date.now();
  const pages = new Map<MarketCategory, Collection>(
    marketCategories.map((c) => [c, demoCollection(q.server, c, now)]),
  );
  const queue: Lookup[] = [];
  // 独立预览只内置有报价的商品，其他格连商品也应能体验空报价和补查。
  const byItem = new Map(catalog.byItem);
  if (
    (q.kind === "offers" || q.kind === "lookup") &&
    q.category !== "crops" &&
    !byItem.has(q.itemId) &&
    !catalog.crops.has(q.itemId)
  )
    byItem.set(q.itemId, { category: q.category, goodsIds: [] });
  const response = await serveMarket(
    q,
    {
      supported: true,
      contacts: true,
      lookup: true,
      catalog: { ...catalog, byItem },
      snapshot: (c) => pages.get(c)?.snapshot,
      categories: () => null,
      candidates: async (c) => pages.get(c)?.candidates ?? [],
      enqueue: (request, batch, expires) => addLookup(queue, request, batch, expires),
    },
    now,
  );
  response.headers.set("X-Loomix-Sample", "demo");
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
