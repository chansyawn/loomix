import { mkdir, writeFile } from "node:fs/promises";
import { datasetFile, WebsiteDatasetSchema } from "@loomix/schema/website-resources";
import { indexSource } from "../../website/scripts/index-source.ts";
import { resolveResourceConfig } from "../../website/scripts/resource-config.ts";
import { marketCatalog, type MarketIndex } from "../src/catalog.ts";

const { manifest, read } = await indexSource(
  resolveResourceConfig(process.argv[2] ?? "production"),
);
const { catalog } = WebsiteDatasetSchema.parse(
  await read(datasetFile("zh-CN"), manifest.languages["zh-CN"].dataset),
);
const items = new Map(catalog.items.map((item) => [item.id, item]));
// 只用中文名缩小官方筛选字典，最终关联始终以商品 ID 为准。
const names: Record<number, string> = {};
const index: MarketIndex = {
  crops: catalog.items.filter((x) => x.kind === "plant" && x.plantType === "crop").map((x) => x.id),
  goods: [],
  names,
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
  names[item.id] = item.name;
  const goodsId = Number(offer.id.slice(offer.shopId.length + 1));
  if (!offer.id.startsWith(offer.shopId + ":") || !Number.isSafeInteger(goodsId) || goodsId <= 0)
    throw new Error("未知的格连商品标识");
  index.goods.push([goodsId, offer.deliveredItemId, category]);
}
const { crops, byGoods, byItem } = marketCatalog(index);
if (!crops.size || !byGoods.size) throw new Error("缺少市集物品映射");
await mkdir(".wrangler", { recursive: true });
await writeFile(".wrangler/catalog.market.json", JSON.stringify(index));
console.log(`市集索引含 ${crops.size} 种作物、${byGoods.size} 个商品、${byItem.size} 件物品`);
