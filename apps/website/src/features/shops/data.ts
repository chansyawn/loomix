import {
  createCatalogIndex,
  hasCatalogItemDetail,
  parseCatalog,
  type Catalog,
  type ListedItem,
  type PurchaseOffer,
  type RecyclePriceValue,
  type Shop,
  type ShopId,
} from "@loomix/schema/catalog";
import { createImageResolver, parseImageIndex } from "@loomix/schema/assets";
import { createResourceReader } from "@/features/resources/reader";
import { catalogCategory, type CatalogCategory } from "@/features/omnidex/category";
import { indexListedItems } from "@/features/omnidex/data/listed-items";
import { defaultShopId, shopOrder } from "./location";
import {
  listedPurchaseOffers,
  priceCurrency,
  type PriceCurrency,
  type ResolveImage,
} from "./quotes";

type PurchaseQuote = Pick<PurchaseOffer, "id" | "price" | "note"> & {
  currency: PriceCurrency;
};

export type ShopRow = {
  id: number;
  name: string;
  category: CatalogCategory;
  clothing: { category: string | null; wearer: "player" | "neighbor" } | null;
  image: string | null;
  hasDetail: boolean;
  purchase: PurchaseQuote[];
  minimumByCurrency: Map<number, number>;
  recycle?: { price: RecyclePriceValue; currency: PriceCurrency };
};

export type ShopPrices = {
  shop: Shop;
  rows: Map<number, ShopRow>;
  hasPurchase: boolean;
  hasRecycle: boolean;
  fixedCurrencies: Map<number, PriceCurrency>;
  recycleKinds: Set<RecyclePriceValue["kind"]>;
};

export function buildShopData(catalog: Catalog, image: ResolveImage) {
  const { items } = createCatalogIndex(catalog);
  const listed = indexListedItems(catalog.items);
  const shops = new Map<ShopId, ShopPrices>(
    catalog.shops.map((shop) => [
      shop.id,
      {
        shop,
        rows: new Map(),
        hasPurchase: false,
        hasRecycle: false,
        fixedCurrencies: new Map(),
        recycleKinds: new Set(),
      },
    ]),
  );
  const seen = new Set<string>();

  function shopRow(data: ShopPrices, item: ListedItem) {
    const existing = data.rows.get(item.id);
    if (existing) return existing;
    const { kind } = item;
    const row: ShopRow = {
      id: item.id,
      name: item.name,
      category: catalogCategory(item),
      clothing:
        kind === "dressUp" || kind === "appearance" || kind === "neighborOutfit"
          ? { category: item.category, wearer: kind === "neighborOutfit" ? "neighbor" : "player" }
          : null,
      image: image(item.image),
      hasDetail: hasCatalogItemDetail(item),
      purchase: [],
      minimumByCurrency: new Map(),
    };
    data.rows.set(item.id, row);
    return row;
  }

  for (const { id, deliveredItemId, shopId, currencyItemId, price, note } of listedPurchaseOffers(
    catalog.purchaseOffers,
    listed,
    items,
  )) {
    const data = shops.get(shopId);
    if (!data) continue;
    const key = JSON.stringify([shopId, deliveredItemId, currencyItemId, price, note]);
    if (seen.has(key)) continue;
    seen.add(key);
    const currency = priceCurrency(items.get(currencyItemId)!, image);
    const row = shopRow(data, listed.get(deliveredItemId)!);
    row.purchase.push({ id, price, note, currency });
    data.hasPurchase = true;
    if (price.kind === "fixed") {
      data.fixedCurrencies.set(currencyItemId, currency);
      const previous = row.minimumByCurrency.get(currencyItemId);
      row.minimumByCurrency.set(currencyItemId, Math.min(previous ?? Infinity, price.amount));
    }
  }

  for (const { itemId, shopId, currencyItemId, price } of catalog.recyclePrices) {
    const data = shops.get(shopId);
    const item = listed.get(itemId);
    const currency = items.get(currencyItemId);
    if (!data || !item || !currency) continue;
    shopRow(data, item).recycle = { price, currency: priceCurrency(currency, image) };
    data.hasRecycle = true;
    data.recycleKinds.add(price.kind);
  }

  const visibleShops = shopOrder.flatMap((id) => {
    const data = shops.get(id);
    return data && (data.rows.size > 0 || id === defaultShopId) ? [data.shop] : [];
  });
  return { shops, visibleShops, listed };
}

export type ShopData = ReturnType<typeof buildShopData>;

export function selectShop({ shops }: ShopData, shopId: ShopId) {
  const data = shops.get(shopId);
  return data && (data.rows.size > 0 || shopId === defaultShopId) ? data : undefined;
}

let pendingShops: Promise<ShopData> | undefined;

export function loadShops() {
  if (pendingShops) return pendingShops;
  const read = createResourceReader();
  pendingShops = Promise.all([read("catalog", parseCatalog), read("image-index", parseImageIndex)])
    .then(([catalog, images]) => buildShopData(catalog, createImageResolver(images)))
    .catch((error: unknown) => {
      pendingShops = undefined;
      throw error;
    });
  return pendingShops;
}
