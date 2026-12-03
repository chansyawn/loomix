import type { createImageResolver } from "@loomix/schema/assets";
import {
  hasCatalogItemDetail,
  type Catalog,
  type ListedItem,
  type PurchaseOffer,
} from "@loomix/schema/catalog";
import type { HairDyeing } from "@loomix/schema/hair-dyeing";
import { catalogCategory, categoryNames } from "../category.ts";
import {
  appearanceUnlockCardsAnchor,
  catalogEntryLocation,
  dishRecipeLocation,
  furnitureRecipesAnchor,
} from "../entry-links.ts";
import { listedPurchaseOffers, purchasePriceTiers } from "../data/purchase-quotes.ts";
import { indexListedItems } from "../data/listed-items.ts";

export function utilityDyeingUses(data: HairDyeing, id: number) {
  return data.colorGroups.flatMap(({ id: groupId, name, unlock }) =>
    (["unlockCost", "dyeCost"] as const).flatMap((field) => {
      const cost = unlock[field];
      return cost?.itemId === id ? [{ groupId, name, field, quantity: cost.quantity }] : [];
    }),
  );
}

export function utilityPaymentUses(
  { items, shops, purchaseOffers }: Catalog,
  id: number,
  image: ReturnType<typeof createImageResolver>,
) {
  const listedById = indexListedItems(items);
  const offers = listedPurchaseOffers(
    purchaseOffers.filter((offer) => offer.currencyItemId === id),
    listedById,
  );
  if (!offers.length) return null;

  const shopIds = new Set(offers.map((offer) => offer.shopId));
  const paymentShops = shops.filter((shop) => shopIds.has(shop.id));
  const shopNames = new Map(paymentShops.map((shop) => [shop.id, shop.name]));
  const byItem = new Map<number, PurchaseOffer[]>();
  for (const offer of offers) {
    const group = byItem.get(offer.deliveredItemId);
    if (group) group.push(offer);
    else byItem.set(offer.deliveredItemId, [offer]);
  }

  const rows = Array.from(byItem, ([itemId, group]) => {
    const item = listedById.get(itemId)!;
    const destination = paymentItemLocation(item, listedById);
    return {
      id: itemId,
      name: item.name,
      image: image(item.image),
      category: categoryNames[catalogCategory(item)],
      ...(destination ? { destination } : {}),
      ...summarizePaymentOffers(group, shopNames),
    };
  });
  return { shops: paymentShops, rows };
}

function paymentItemLocation(item: ListedItem, items: ReadonlyMap<number, ListedItem>) {
  if (hasCatalogItemDetail(item)) return catalogEntryLocation(item);
  if (item.kind === "appearanceUnlockCard") {
    const appearance = items.get(item.unlocksAppearanceId);
    if (appearance?.kind === "appearance")
      return { ...catalogEntryLocation(appearance), hash: appearanceUnlockCardsAnchor };
  }
  if (item.kind === "inspoCard") {
    const product = items.get(item.recipe.productId);
    if (product && hasCatalogItemDetail(product))
      return {
        ...catalogEntryLocation(product),
        hash: product.kind === "furniture" ? furnitureRecipesAnchor : undefined,
      };
  }
  if (item.kind === "cookingRecipeItem" && items.get(item.productId)?.kind === "dish")
    return dishRecipeLocation(item.productId);
}

function summarizePaymentOffers(
  offers: PurchaseOffer[],
  shopNames: ReadonlyMap<PurchaseOffer["shopId"], string>,
) {
  const amounts = offers.flatMap(({ price }) =>
    price.kind === "fixed" ? [price.amount] : price.entries.map(({ amount }) => amount),
  );
  const regular = offers.flatMap(({ price, note }) =>
    price.kind === "fixed" && note === undefined ? [price.amount] : [],
  );
  const amount = Math.min(...(regular.length ? regular : amounts));
  const supplemental = new Map<string, { key: string; label: string; amount: number }>();
  for (const { shopId, price, note } of offers) {
    if (price.kind === "fixed" && note === undefined && price.amount === amount) continue;
    const shop = shopNames.size > 1 ? shopNames.get(shopId) : undefined;
    const details =
      price.kind === "fixed"
        ? [{ label: note ?? "其他报价", amount: price.amount }]
        : purchasePriceTiers(price).map(({ label, amount }) => ({
            label: note ? `${note} · 当日${label}` : `当日${label}`,
            amount,
          }));
    for (const detail of details) {
      const label = shop ? `${shop} · ${detail.label}` : detail.label;
      const key = JSON.stringify([label, detail.amount]);
      supplemental.set(key, { key, label, amount: detail.amount });
    }
  }
  return {
    amount,
    fromMinimum: regular.length === 0 && amounts.some((price) => price !== amount),
    supplemental: [...supplemental.values()],
  };
}

const amountFormat = new Intl.NumberFormat("zh-CN");

export function formatCurrencyAmount(amount: number) {
  return amount === 0 ? "免费" : amountFormat.format(amount);
}
