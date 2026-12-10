import { notFound } from "@tanstack/react-router";
import { readWebsiteView, websiteViews } from "@/features/resources/views";
import {
  createCatalogIndex,
  hasCatalogItemDetail,
  parseCatalog,
  type Catalog,
  type ListedItem,
  type RecyclePriceValue,
  type Shop,
  type ShopId,
} from "@loomix/schema/catalog";
import { createImageResolver, parseImageIndex, type ImageIndex } from "@loomix/schema/assets";
import { createResourceReader } from "@/features/resources/reader";
import { catalogCategory, type CatalogCategory } from "@/features/omnidex/category";
import { createCardProjector, type CardReference } from "@/features/omnidex/cards/data";
import { indexListedItems } from "@/features/omnidex/data/listed-items";
import { cardReferenceLocation } from "@/features/omnidex/entry-location";
import { defaultShopId, shopOrder } from "./location";
import { createRecyclePricePresenter, type RecycleDisplayPrice } from "./recycle-price";
import {
  commonPurchaseNote,
  groupOffers,
  listedPurchaseOffers,
  priceCurrency,
  purchasePriceKey,
  purchaseSourceLabels,
  type PriceCurrency,
  type PurchaseQuote,
} from "./quotes";

export type ShopRow = {
  id: number;
  name: string;
  category: CatalogCategory;
  clothing: { category: string | null; wearer: "player" | "neighbor" } | null;
  image: string | null;
  hasDetail: boolean;
  card?: CardReference & { location: ReturnType<typeof cardReferenceLocation> };
  purchase: PurchaseQuote[];
  purchaseRangesByCurrency: Map<number, { min: number; max: number }>;
  recycle?: { price: RecycleDisplayPrice; currency: PriceCurrency };
};

export type ShopPrices = {
  shop: Shop;
  rows: Map<number, ShopRow>;
  hasPurchase: boolean;
  hasRecycle: boolean;
  purchaseCurrencies: Map<number, PriceCurrency>;
  sortableRecycleKinds: Set<RecyclePriceValue["kind"]>;
};

export function buildShopData(catalog: Catalog, imageIndex: ImageIndex) {
  const { items } = createCatalogIndex(catalog);
  const listed = indexListedItems(catalog.items);
  const image = createImageResolver(imageIndex);
  const projectCard = createCardProjector(items, imageIndex);
  const shops = new Map<ShopId, ShopPrices>(
    catalog.shops.map((shop) => [
      shop.id,
      {
        shop,
        rows: new Map(),
        hasPurchase: false,
        hasRecycle: false,
        purchaseCurrencies: new Map(),
        sortableRecycleKinds: new Set(),
      },
    ]),
  );
  function shopRow(data: ShopPrices, item: ListedItem) {
    const existing = data.rows.get(item.id);
    if (existing) return existing;
    const { kind } = item;
    const card = projectCard(item);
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
      card: card && {
        kind: card.kind,
        targetId: card.targetId,
        face: card.face,
        location: cardReferenceLocation(card),
      },
      purchase: [],
      purchaseRangesByCurrency: new Map(),
    };
    data.rows.set(item.id, row);
    return row;
  }

  const purchaseGroups = groupOffers(
    listedPurchaseOffers(catalog.purchaseOffers, listed, items),
    (offer) =>
      JSON.stringify([
        offer.shopId,
        offer.deliveredItemId,
        purchasePriceKey(offer),
        offer.shopId === "glennsGoods" ? undefined : offer.note,
      ]),
  );
  for (const offers of purchaseGroups.values()) {
    const { id, deliveredItemId, shopId, currencyItemId, price } = offers[0]!;
    const data = shops.get(shopId);
    if (!data) continue;
    const currency = priceCurrency(items.get(currencyItemId)!, image);
    const row = shopRow(data, listed.get(deliveredItemId)!);
    row.purchase.push({
      id,
      price,
      note: commonPurchaseNote(offers),
      currency,
      sourceLabels: purchaseSourceLabels(data.shop, offers),
    });
    data.hasPurchase = true;
    data.purchaseCurrencies.set(currencyItemId, currency);
    const range = row.purchaseRangesByCurrency.get(currencyItemId) ?? {
      min: Infinity,
      max: -Infinity,
    };
    for (const { amount } of price.kind === "fixed" ? [price] : price.entries) {
      range.min = Math.min(range.min, amount);
      range.max = Math.max(range.max, amount);
    }
    row.purchaseRangesByCurrency.set(currencyItemId, range);
  }

  const presentRecyclePrice = createRecyclePricePresenter(catalog.recyclePrices);
  for (const { itemId, shopId, currencyItemId, price } of catalog.recyclePrices) {
    const data = shops.get(shopId);
    const item = listed.get(itemId);
    const currency = items.get(currencyItemId);
    if (!data || !item || !currency) continue;
    const displayPrice = presentRecyclePrice(price, item);
    shopRow(data, item).recycle = { price: displayPrice, currency: priceCurrency(currency, image) };
    data.hasRecycle = true;
    if (displayPrice.kind !== "ingredients" || displayPrice.estimate) {
      data.sortableRecycleKinds.add(displayPrice.kind);
    }
  }

  const visibleShops = shopOrder.flatMap((id) => {
    const data = shops.get(id);
    return data && (data.rows.size > 0 || id === defaultShopId) ? [data.shop] : [];
  });
  return { shops, visibleShops };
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
    .then(([catalog, images]) => buildShopData(catalog, images))
    .catch((error: unknown) => {
      pendingShops = undefined;
      throw error;
    });
  return pendingShops;
}

export async function loadShop(id: ShopId) {
  if (websiteViews) {
    const view = await readWebsiteView<{ data: ShopPrices | null; shops: Shop[] }>(`shops/${id}`);
    if (!view.data) throw notFound();
    return { data: view.data, shops: view.shops };
  }
  const catalog = await loadShops();
  const data = selectShop(catalog, id);
  if (!data) throw notFound();
  return { data, shops: catalog.visibleShops };
}
