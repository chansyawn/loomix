import type { createImageResolver } from "@loomix/schema/assets";
import type { Catalog, PurchasePrice, Shop } from "@loomix/schema/catalog";
import { createCatalogIndex } from "@loomix/schema/catalog";
import {
  commonPurchaseNote,
  groupOffers,
  listedPurchaseOffers,
  purchasePriceKey,
  purchaseSourceLabels,
} from "@/features/shops/quotes";
import { indexListedItems } from "./listed-items";

interface PurchaseQuote {
  key: string;
  kind: PurchasePrice["kind"];
  amountLabel: string;
  priceLabel: string;
  currencyImage: string | null;
  note: string | null;
  sourceLabels: string[];
}

export interface ShopPurchaseQuotes extends Shop {
  prices: PurchaseQuote[];
}

export function purchasePriceTiers(price: Extract<PurchasePrice, { kind: "dailyPurchaseCount" }>) {
  const ranges: { first: number; last: number; amount: number }[] = [];
  for (const { purchasedToday, amount } of price.entries) {
    const count = purchasedToday + 1;
    const previous = ranges.at(-1);
    if (previous && previous.last + 1 === count && previous.amount === amount) {
      previous.last = count;
    } else {
      ranges.push({ first: count, last: count, amount });
    }
  }
  return ranges.map(({ first, last, amount }) => {
    const count = first === last ? first : `${first}–${last}`;
    return { label: `第 ${count} 次`, amount };
  });
}

export function formatPurchasePrice(price: PurchasePrice, currency?: string): string {
  const unit = currency ? ` ${currency}` : "";
  if (price.kind === "fixed") return `${price.amount}${unit}`;
  const labels = purchasePriceTiers(price).map(({ label, amount }) => `${label} ${amount}${unit}`);
  return `当日${labels.join("，")}`;
}

export function indexPurchaseQuotes(
  catalog: Catalog,
  image: ReturnType<typeof createImageResolver>,
) {
  const items = indexListedItems(catalog.items);
  const { items: currencies } = createCatalogIndex(catalog);
  const shops = new Map(catalog.shops.map((shop) => [shop.id, shop]));
  const byItem = new Map<number, ShopPurchaseQuotes[]>();
  for (const [itemId, offers] of groupOffers(
    listedPurchaseOffers(catalog.purchaseOffers, items, currencies),
    (offer) => offer.deliveredItemId,
  )) {
    const groups: ShopPurchaseQuotes[] = [];
    for (const [shopId, shopOffers] of groupOffers(offers, (offer) => offer.shopId)) {
      const shop = shops.get(shopId)!;
      shopOffers.sort(
        (left, right) => Number(left.note !== undefined) - Number(right.note !== undefined),
      );
      const prices = Array.from(groupOffers(shopOffers, purchasePriceKey), ([key, quotes]) => {
        const { currencyItemId, price } = quotes[0]!;
        const currency = currencies.get(currencyItemId)!;
        return {
          key,
          kind: price.kind,
          amountLabel: formatPurchasePrice(price),
          priceLabel: formatPurchasePrice(price, currency.name),
          currencyImage: image(currency.image),
          note: commonPurchaseNote(quotes) ?? null,
          sourceLabels: purchaseSourceLabels(shop, quotes),
        };
      });
      groups.push({ ...shop, prices });
    }
    byItem.set(itemId, groups);
  }
  return byItem;
}

export function purchasePriceSummary(
  shops: readonly ShopPurchaseQuotes[] | undefined,
): string | null {
  if (!shops?.length) return null;
  return shops
    .flatMap(({ name, prices }) =>
      prices.map(({ priceLabel }) => (shops.length > 1 ? `${name} ${priceLabel}` : priceLabel)),
    )
    .join(" / ");
}
