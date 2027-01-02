import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { datasetFile } from "@loomix/schema/dataset";
import {
  WebsiteDatasetSchema,
  decodeView,
  viewFile,
  shopSlugs,
  type MarketCrop,
  type ViewPath,
} from "@loomix/schema/website-resources";
import { verifyMarketSelection } from "../../website/src/features/market/selection.ts";
import type { ShopView } from "../../website/src/features/shops/data.ts";
import { indexSource } from "../../website/scripts/index-source.ts";
import { resolveResourceConfig } from "../../website/scripts/resource-config.ts";
import { marketCatalog, type MarketIndex } from "../src/market/catalog.ts";

export async function buildMarketCatalog(mode: string) {
  const { manifest, read, files } = await indexSource(resolveResourceConfig(mode));
  async function view(path: ViewPath) {
    const file = files.get(viewFile("zh-CN", path));
    if (!file) throw new Error("市集缺少网站视图：" + path);
    return decodeView(await read(file.path, file), "zh-CN", path).data;
  }
  const { catalog } = WebsiteDatasetSchema.parse(
    await read(datasetFile("zh-CN"), manifest.languages["zh-CN"].dataset),
  );
  const items = new Map(catalog.items.map((item) => [item.id, item]));
  // 只用中文名缩小官方筛选字典，最终关联始终以商品 ID 为准。
  const names: Record<number, string> = {};
  const index: MarketIndex = {
    crops: catalog.items
      .filter((x) => x.kind === "plant" && x.plantType === "crop")
      .map((x) => x.id),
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
  const [market, shop] = await Promise.all([
    view("market/crops"),
    view(`shops/${shopSlugs.glennsGoods}`),
  ]);
  const listed = market as MarketCrop[];
  if (listed.length !== crops.size || listed.some(({ id }) => !crops.has(id)))
    throw new Error("菜市视图与采集索引不一致");
  const { currentShop } = shop as { currentShop: ShopView };
  verifyMarketSelection(currentShop.rowsByItemId.values(), byItem);
  const dir = new URL("../generated/", import.meta.url);
  await mkdir(dir, { recursive: true });
  const file = new URL("catalog.market.json", dir);
  const json = JSON.stringify(index);
  // 避免重复启动开发服务时触发其他实例重载，也避免读到未写完的 JSON。
  if ((await readFile(file, "utf8").catch(() => null)) !== json) {
    const temporary = new URL("catalog-" + process.pid + ".tmp", dir);
    await writeFile(temporary, json);
    await rename(temporary, file);
  }
  console.log(`市集索引含 ${crops.size} 种作物、${byGoods.size} 个商品、${byItem.size} 件物品`);
}

if (import.meta.main) await buildMarketCatalog(process.argv[2] ?? "production");
