import type { createImageResolver } from "@loomix/schema/assets";
import type {
  Catalog,
  ListedItem,
  PurchaseOffer,
  PurchasePrice,
  Shop,
} from "@loomix/schema/catalog";
import { indexListedItems } from "./listed-items.ts";

interface PurchaseQuote {
  key: string;
  amountLabel: string;
  priceLabel: string;
  currencyImage: string | null;
  note: string | null;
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

function priceKey({ currencyItemId, price }: PurchaseOffer): string {
  const amounts =
    price.kind === "fixed"
      ? price.amount
      : price.entries.map(({ purchasedToday, amount }) => [purchasedToday, amount]);
  return JSON.stringify([currencyItemId, amounts]);
}

function groupOffers<Key>(offers: PurchaseOffer[], keyOf: (offer: PurchaseOffer) => Key) {
  const groups = new Map<Key, PurchaseOffer[]>();
  for (const offer of offers) {
    const key = keyOf(offer);
    const group = groups.get(key);
    if (group) group.push(offer);
    else groups.set(key, [offer]);
  }
  return groups;
}

export function listedPurchaseOffers(
  offers: readonly PurchaseOffer[],
  items: ReadonlyMap<number, ListedItem>,
) {
  return offers.filter(
    ({ deliveredItemId, currencyItemId }) =>
      items.has(deliveredItemId) && items.has(currencyItemId),
  );
}

export function indexPurchaseQuotes(
  catalog: Catalog,
  image: ReturnType<typeof createImageResolver>,
) {
  const items = indexListedItems(catalog.items);
  const shops = new Map(catalog.shops.map((shop) => [shop.id, shop]));
  const byItem = new Map<number, ShopPurchaseQuotes[]>();
  for (const [itemId, offers] of groupOffers(
    listedPurchaseOffers(catalog.purchaseOffers, items),
    (offer) => offer.deliveredItemId,
  )) {
    const groups: ShopPurchaseQuotes[] = [];
    for (const [shopId, shopOffers] of groupOffers(offers, (offer) => offer.shopId)) {
      shopOffers.sort(
        (left, right) => Number(left.note !== undefined) - Number(right.note !== undefined),
      );
      const prices = Array.from(groupOffers(shopOffers, priceKey), ([key, sources]) => {
        const { currencyItemId, price, note } = sources[0];
        const currency = items.get(currencyItemId)!;
        return {
          key,
          amountLabel: formatPurchasePrice(price),
          priceLabel: formatPurchasePrice(price, currency.name),
          currencyImage: image(currency.image),
          note: note && sources.every((source) => source.note === note) ? note : null,
        };
      });
      groups.push({ ...shops.get(shopId)!, prices });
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
