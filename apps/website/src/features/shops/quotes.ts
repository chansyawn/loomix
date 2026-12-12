import { m } from "@/paraglide/messages.js";
import type { createImageResolver } from "@loomix/schema/assets";
import type {
  Item,
  ListedItem,
  PurchaseOffer,
  PurchasePrice,
  RecyclePrice,
  Shop,
} from "@loomix/schema/catalog";
import { createRecyclePricePresenter, type RecycleDisplayPrice } from "./recycle-price";

export type ResolveImage = ReturnType<typeof createImageResolver>;
export type PriceCurrency = { name: string; image: string | null };
export type PurchaseQuote = Pick<PurchaseOffer, "id" | "price"> & {
  note?: string | null;
  currency: PriceCurrency;
  sourceLabels: string[];
};

export function priceCurrency(item: Item, image: ResolveImage): PriceCurrency {
  return { name: item.name, image: image(item.image) };
}

export function listedPurchaseOffers(
  offers: readonly PurchaseOffer[],
  items: ReadonlyMap<number, ListedItem>,
  currencies: ReadonlyMap<number, Item>,
) {
  return offers.filter(
    ({ deliveredItemId, currencyItemId }) =>
      items.has(deliveredItemId) && currencies.has(currencyItemId),
  );
}

export function purchasePriceKey({ currencyItemId, price }: PurchaseOffer): string {
  const amounts =
    price.kind === "fixed"
      ? price.amount
      : price.entries.map(({ purchasedToday, amount }) => [purchasedToday, amount]);
  return JSON.stringify([currencyItemId, amounts]);
}

export function groupOffers<Key>(
  offers: readonly PurchaseOffer[],
  keyOf: (offer: PurchaseOffer) => Key,
) {
  const groups = new Map<Key, PurchaseOffer[]>();
  for (const offer of offers) {
    const key = keyOf(offer);
    const group = groups.get(key);
    if (group) group.push(offer);
    else groups.set(key, [offer]);
  }
  return groups;
}

export function commonPurchaseNote(offers: readonly PurchaseOffer[]) {
  const note = offers[0]?.note;
  return note && offers.every((offer) => offer.note === note) ? note : undefined;
}

type SourceKind = NonNullable<PurchaseOffer["sources"]>[number]["kind"];

const sourceNames = new Map<SourceKind, () => string>([
  ["dailyRefresh", m.daily_refresh],
  ["fixedShelf", m.fixed_shelf],
  ["cropSeed", m.seed_shelf],
]);

export function purchaseSourceLabels(shop: Shop, offers: readonly PurchaseOffer[]): string[] {
  const tabsByKind = new Map<SourceKind, Set<number>>();
  for (const offer of offers) {
    for (const { kind, tabIds } of offer.sources ?? []) {
      const ids = tabsByKind.get(kind) ?? new Set<number>();
      for (const id of tabIds) ids.add(id);
      tabsByKind.set(kind, ids);
    }
  }
  return Array.from(sourceNames).flatMap(([kind, label]) => {
    const name = label();
    const ids = tabsByKind.get(kind);
    if (!ids) return [];
    const tabs = shop.tabs?.filter(({ id }) => ids.has(id)).map((tab) => tab.name) ?? [];
    return [tabs.length ? `${name} · ${tabs.join(m.list_separator())}` : name];
  });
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
    return { label: m.price_tier({ count }), amount };
  });
}

export function formatPurchasePrice(price: PurchasePrice, currency?: string): string {
  const unit = currency ? ` ${currency}` : "";
  if (price.kind === "fixed") return `${price.amount}${unit}`;
  const labels = purchasePriceTiers(price).map(({ label, amount }) => `${label} ${amount}${unit}`);
  return m.price_today({ labels: labels.join(m.clause_separator()) });
}

export type ShopRecycleQuote = {
  shop: Shop;
  price: RecycleDisplayPrice;
  currency: PriceCurrency;
};

export function itemRecycleQuotes(
  records: readonly RecyclePrice[],
  id: number,
  shops: readonly Shop[],
  items: readonly Item[],
  image: ResolveImage,
): ShopRecycleQuote[] {
  return indexItemRecycleQuotes(records, new Set([id]), shops, items, image).get(id) ?? [];
}

export function indexItemRecycleQuotes(
  records: readonly RecyclePrice[],
  ids: ReadonlySet<number>,
  shops: readonly Shop[],
  items: readonly Item[],
  image: ResolveImage,
) {
  const quotes = new Map<number, ShopRecycleQuote[]>();
  const selected = records.filter(({ itemId }) => ids.has(itemId));
  if (!selected.length) return quotes;
  const shopsById = new Map(shops.map((shop) => [shop.id, shop]));
  const itemsById = new Map(items.map((item) => [item.id, item]));
  const presentRecyclePrice = createRecyclePricePresenter(records);
  for (const { itemId, shopId, currencyItemId, price } of selected) {
    const shop = shopsById.get(shopId);
    const currency = itemsById.get(currencyItemId);
    if (!shop || !currency) continue;
    const row = {
      shop,
      price: presentRecyclePrice(price, itemsById.get(itemId)),
      currency: priceCurrency(currency, image),
    };
    const group = quotes.get(itemId);
    if (group) group.push(row);
    else quotes.set(itemId, [row]);
  }
  return quotes;
}
