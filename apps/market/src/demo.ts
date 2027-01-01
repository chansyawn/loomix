import { gameServers, type GameServer } from "@loomix/schema/game-servers";
import { marketCategories, marketInterval, type MarketCategory } from "@loomix/schema/market";
import { marketCatalog, type MarketCatalog } from "./catalog.ts";
import { marketQuery, type MarketQuery, type RefreshQuery } from "./request.ts";
import { serveMarket, type BoardStore } from "./serve.ts";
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
  const start = hours.findLast((hour) => hour <= current) ?? hours.at(-1)! - 24;
  const end = hours.find((hour) => hour > current) ?? hours[0] + 24;
  const day = local.setUTCHours(0, 0, 0, 0) - offset;
  return { start: day + start * 3_600_000, end: day + end * 3_600_000 };
}

export function demoCollection(server: GameServer, category: MarketCategory, now: number) {
  const slot = Math.floor(now / marketInterval);
  const batchEnd = demoBatch(server, category, now).end / 1000;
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
          category_l2: goods ? 1 : 0,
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
    ...demoPublisher(server, i + 101, i !== 0 || itemId === 120054),
    price: category === "crops" ? (cropPrices.get(itemId) ?? 18) - (seed % 3) - i : 80 + seed + i,
    visitCodeExpiresAt: null,
  }));
  return { candidates, invalidated: [] };
}

function sampleResponse(response: Response) {
  response.headers.set("X-Loomix-Sample", "demo");
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

// 预览无持久化、无账号、无网络访问。
function sampleStore(
  q: MarketQuery,
  now: number,
  sampledAt: (c: MarketCategory) => number = () => now,
) {
  const samples = new Map<MarketCategory, Collection>(
    marketCategories.map((c) => [c, demoCollection(q.server, c, sampledAt(c))]),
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
    categories: () => null,
    candidates: async (c) => samples.get(c)?.candidates ?? [],
    refresh: async (query) => {
      const sample = samples.get(query.category)!;
      sample.snapshot.board.checkedAt[query.itemId] = new Date(now).toISOString();
      return undefined;
    },
  };
  return { samples, store };
}

export async function demoResponse(req: Request) {
  const q = marketQuery(req);
  if (q instanceof Response) return q;
  const now = Date.now();
  return sampleResponse(await serveMarket(q, sampleStore(q, now).store, now));
}

// 账号暂停只阻断上游采集。本轮汇总和明细使用同一份样本，换轮后一起失效。
export async function demoOutageResponse(q: MarketQuery, mode: "paused" | "expired") {
  const now = Date.now();
  // 固定在本轮开始时，避免每隔五分钟凭空产生新版本和采集时间。
  const { samples, store } = sampleStore(
    q,
    now,
    (category) => demoBatch(q.server, category, now).start,
  );
  store.canRefresh = () => false;
  if (mode === "expired") samples.clear();
  for (const { snapshot } of samples.values()) {
    snapshot.board.status = "delayed";
    snapshot.board.version += "-paused";
  }
  return sampleResponse(await serveMarket(q, store, now));
}
