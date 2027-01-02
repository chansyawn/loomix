import { datasetFile } from "@loomix/schema/dataset";
import {
  WebsiteDatasetSchema,
  decodeView,
  viewFile,
  shopSlugs,
  type MarketCrop,
  type ViewPath,
} from "@loomix/schema/website-resources";
import {
  marketCatalog,
  dailyCurrency,
  dailyMarketCategory,
  type DailyQuote,
  type MarketIndex,
} from "@loomix/schema/market/catalog";
import type { ShopCategory } from "@loomix/schema/market";
import { indexSource } from "./index-source.ts";
import type { ResourceConfig } from "./resource-config.ts";

type MarketRow = { id: number; category: string; purchase: DailyQuote<unknown>[] };

// 用实际发布的格连视图核对列表和详情共用的补采入口，防止分类与采集索引漂移。
export function verifyMarketSelection(
  rows: Iterable<MarketRow>,
  index: ReadonlyMap<number, { category: ShopCategory }>,
) {
  const missing = new Set(index.keys());
  for (const row of rows) {
    if (!dailyCurrency(row.purchase)) continue;
    const category = dailyMarketCategory(row.category);
    if (!category || index.get(row.id)?.category !== category)
      throw new Error(`格连每日刷新物品 ${row.id} 与市集索引分类不一致`);
    missing.delete(row.id);
  }
  if (missing.size) throw new Error(`格连商店缺少市集物品：${[...missing].join("、")}`);
}

export async function marketIndex(resources: ResourceConfig) {
  const { manifest, read, files } = await indexSource(resources);
  async function view(path: ViewPath) {
    const file = files.get(viewFile("zh-CN", path));
    if (!file) throw new Error("市集缺少网站视图：" + path);
    return decodeView(await read(file.path, file), "zh-CN", path).data;
  }
  const { catalog } = WebsiteDatasetSchema.parse(
    await read(datasetFile("zh-CN"), manifest.languages["zh-CN"].dataset),
  );
  const items = new Map(catalog.items.map((item) => [item.id, item]));
  const index: MarketIndex = {
    crops: catalog.items
      .filter((x) => x.kind === "plant" && x.plantType === "crop")
      .map((x) => x.id),
    goods: [],
  };
  for (const offer of catalog.purchaseOffers) {
    if (offer.shopId !== "glennsGoods" || !offer.sources?.some((x) => x.kind === "dailyRefresh"))
      continue;
    const item = items.get(offer.deliveredItemId);
    // 活动的家具栏也收录道路解锁和创想礼盒。新增每日刷新种类时先对照活动分类。
    if (
      !item ||
      !(
        item.kind === "furniture" ||
        item.kind === "clothing" ||
        item.kind === "roadUnlock" ||
        (item.kind === "utilityItem" && item.giftBox)
      )
    )
      throw new Error("请核对格连每日刷新商品的市集分类：" + offer.id);
    const category = item.kind === "clothing" ? "clothing" : "furniture";
    const levelThree = offer.sources.some(
      (source) => source.kind === "dailyRefresh" && source.shopLevel === 3,
    );
    const goodsId = Number(offer.id.slice(offer.shopId.length + 1));
    if (!offer.id.startsWith(offer.shopId + ":") || !Number.isSafeInteger(goodsId) || goodsId <= 0)
      throw new Error("未知的格连商品标识");
    index.goods.push([goodsId, offer.deliveredItemId, category, levelThree]);
  }
  const { crops, byGoods, byItem } = marketCatalog(index);
  if (!crops.size || !byGoods.size) throw new Error("缺少市集物品映射");
  const [market, shop] = await Promise.all([
    view("market/crops"),
    view(`shops/${shopSlugs.glennsGoods}`),
  ]);
  const listed = market as MarketCrop[];
  if (listed.length !== crops.size || listed.some(({ id }) => !crops.has(id)))
    throw new Error("菜市视图与采集索引不一致");
  const { currentShop } = shop as { currentShop: { rowsByItemId: Map<number, MarketRow> } };
  verifyMarketSelection(currentShop.rowsByItemId.values(), byItem);
  console.log(`市集索引含 ${crops.size} 种作物、${byGoods.size} 个商品、${byItem.size} 件物品`);
  return index;
}
