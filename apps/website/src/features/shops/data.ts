import type { GameplayTagIndex } from "@loomix/schema/gameplay-tags";
import type { Choice } from "../omnidex/filter-types";
import { notFound } from "@tanstack/react-router";
import { readWebsiteView } from "@/features/resources/views";
import { shopSlugs } from "@loomix/schema/website-resources";
import {
  createCatalogIndex,
  hasCatalogItemDetail,
  type Catalog,
  type ListedItem,
  type RecyclePriceValue,
  type Shop,
  type ShopId,
} from "@loomix/schema/catalog";
import { createImageResolver, type ImageIndex } from "@loomix/schema/assets";
import { omnidexCategory, type OmnidexCategory } from "@/features/omnidex/category";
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
  category: OmnidexCategory;
  clothing: { category: Choice | null; wearer: "player" | "neighbor" } | null;
  image: string | null;
  hasDetail: boolean;
  card?: CardReference & { location: ReturnType<typeof cardReferenceLocation> };
  purchase: PurchaseQuote[];
  purchaseRangesByCurrency: Map<number, { min: number; max: number }>;
  recycle?: { price: RecycleDisplayPrice; currency: PriceCurrency };
};

export type ShopView = {
  shop: Shop;
  rowsByItemId: Map<number, ShopRow>;
  hasPurchase: boolean;
  hasRecycle: boolean;
  purchaseCurrencies: Map<number, PriceCurrency>;
  sortableRecycleKinds: Set<RecyclePriceValue["kind"]>;
};

function wardrobeCategory(item: ListedItem, tags: GameplayTagIndex): Choice | null {
  if (item.kind === "neighborOutfit" && item.slotName)
    return { value: "slot-" + item.slotId, label: item.slotName };
  if (item.kind === "clothing" && item.omnidexTab)
    return { value: "tab-" + item.omnidexTab.id, label: item.omnidexTab.label };
  if (item.kind === "appearance") {
    const tag = item.tagIds
      .map((id) => tags.get(id))
      .find((tag) => tag.internalName === "发型" || tag.internalName === "眼睛");
    if (tag?.displayName) return { value: "tag-" + tag.id, label: tag.displayName };
  }
  return null;
}
export function buildShopData(catalog: Catalog, imageIndex: ImageIndex, tags: GameplayTagIndex) {
  const { items } = createCatalogIndex(catalog);
  const listed = indexListedItems(catalog.items);
  const image = createImageResolver(imageIndex);
  const projectCard = createCardProjector(items, imageIndex);
  const shops = new Map<ShopId, ShopView>(
    catalog.shops.map((shop) => [
      shop.id,
      {
        shop,
        rowsByItemId: new Map(),
        hasPurchase: false,
        hasRecycle: false,
        purchaseCurrencies: new Map(),
        sortableRecycleKinds: new Set(),
      },
    ]),
  );
  function shopRow(data: ShopView, item: ListedItem) {
    const existing = data.rowsByItemId.get(item.id);
    if (existing) return existing;
    const { kind } = item;
    const card = projectCard(item);
    const row: ShopRow = {
      id: item.id,
      name: item.name,
      category: omnidexCategory(item),
      clothing:
        kind === "clothing" || kind === "appearance" || kind === "neighborOutfit"
          ? {
              category: wardrobeCategory(item, tags),
              wearer: kind === "neighborOutfit" ? "neighbor" : "player",
            }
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
    data.rowsByItemId.set(item.id, row);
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
    return data && (data.rowsByItemId.size > 0 || id === defaultShopId) ? [data.shop] : [];
  });
  return { shops, visibleShops };
}

export type ShopData = ReturnType<typeof buildShopData>;

export function selectShop({ shops }: ShopData, shopId: ShopId) {
  const data = shops.get(shopId);
  return data && (data.rowsByItemId.size > 0 || shopId === defaultShopId) ? data : undefined;
}

export async function loadShop(id: ShopId) {
  const { currentShop, visibleShops } = await readWebsiteView<{
    currentShop: ShopView | null;
    visibleShops: Shop[];
  }>(`shops/${shopSlugs[id]}`);
  if (!currentShop) throw notFound();
  return { currentShop, visibleShops };
}
