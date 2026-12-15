import type { GameplayTagIndex } from "@loomix/schema/gameplay-tags";
import type { Choice } from "@/features/omnidex/filters/filter-types";
import { notFound } from "@tanstack/react-router";
import { PageView } from "@/features/resources/page-view";
import { readWebsiteView } from "@/features/resources/views";
import { shopSlugs } from "@loomix/schema/website-resources";
import {
  createCatalogIndex,
  hasCatalogItemDetail,
  type Catalog,
  type ListedItem,
  type SellPriceValue,
  type Shop,
  type ShopId,
} from "@loomix/schema/catalog";
import { createImageResolver, type ImageIndex } from "@loomix/schema/assets";
import { omnidexCategory, type OmnidexCategory } from "@/features/omnidex/category";
import { createCardProjector, type CardReference } from "@/features/omnidex/cards/data";
import { indexListedItems, itemAliases } from "@/features/omnidex/data/listed-items";
import { defaultShopId, shopOrder } from "./location";
import { createSellPricePresenter, type SellDisplayPrice } from "./sell-price";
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
  aliases?: string[];
  category: OmnidexCategory;
  thumbnailSize?: "wide";
  clothing?: { category: Choice | null; wearer: "player" | "neighbor" };
  image: string | null;
  rarity: number | null;
  hasDetail: boolean;
  houseNeighborId?: number;
  card?: CardReference;
  purchase: PurchaseQuote[];
  purchaseRangesByCurrency?: Map<number, { min: number; max: number }>;
  sell?: { price: SellDisplayPrice; currency: PriceCurrency };
};

export type ShopView = {
  shop: Shop;
  rowsByItemId: Map<number, ShopRow>;
  hasPurchase: boolean;
  hasSell: boolean;
  purchaseCurrencies: Map<number, PriceCurrency>;
  sortableSellKinds: Set<SellPriceValue["kind"]>;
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
export function buildShopData(
  catalog: Catalog,
  imageIndex: ImageIndex,
  tags: GameplayTagIndex,
  houses: ReadonlyMap<number, number> = new Map(),
) {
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
        hasSell: false,
        purchaseCurrencies: new Map(),
        sortableSellKinds: new Set(),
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
      ...itemAliases(item, card && items.get(card.targetId)),
      category: omnidexCategory(item),
      thumbnailSize: kind === "decalGroupUnlock" ? "wide" : undefined,
      clothing:
        data.shop.id === "neighborWardrobe" &&
        (kind === "clothing" || kind === "appearance" || kind === "neighborOutfit")
          ? {
              category: wardrobeCategory(item, tags),
              wearer: kind === "neighborOutfit" ? "neighbor" : "player",
            }
          : undefined,
      image: image(item.image),
      rarity: item.rarity,
      hasDetail: hasCatalogItemDetail(item),
      houseNeighborId: houses.get(item.id),
      card: card && { kind: card.kind, targetId: card.targetId, face: card.face },
      purchase: [],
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
    row.purchaseRangesByCurrency ??= new Map();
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

  const presentSellPrice = createSellPricePresenter(catalog.sellPrices);
  for (const { itemId, shopId, currencyItemId, price } of catalog.sellPrices) {
    const data = shops.get(shopId);
    const item = listed.get(itemId);
    const currency = items.get(currencyItemId);
    if (!data || !item || !currency) continue;
    const displayPrice = presentSellPrice(price, item);
    shopRow(data, item).sell = { price: displayPrice, currency: priceCurrency(currency, image) };
    data.hasSell = true;
    if (displayPrice.kind !== "ingredients" || displayPrice.estimate) {
      data.sortableSellKinds.add(displayPrice.kind);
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
  const path = `shops/${shopSlugs[id]}` as const;
  const { currentShop, visibleShops } = await readWebsiteView<{
    currentShop: ShopView | null;
    visibleShops: Shop[];
  }>(path);
  if (!currentShop) throw notFound();
  return { shop: currentShop.shop, view: new PageView(path, { currentShop, visibleShops }) };
}
