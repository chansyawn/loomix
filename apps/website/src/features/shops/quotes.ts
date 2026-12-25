import { m } from "@/paraglide/messages.js";
import type { createImageResolver } from "@loomix/schema/assets";
import type {
  Item,
  ListedItem,
  PurchaseOffer,
  PurchaseOfferSource,
  PurchasePrice,
  SellPrice,
  Shop,
  ShopTab,
} from "@loomix/schema/catalog";
import { createSellPricePresenter, type SellDisplayPrice } from "./sell-price";

export type ResolveImage = ReturnType<typeof createImageResolver>;
export type PriceCurrency = { name: string; image: string | null };
export type PurchaseQuote = Pick<PurchaseOffer, "id" | "price" | "currencyItemId"> & {
  note?: string | null;
  currency: PriceCurrency;
  sources: PurchaseOfferSource[];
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

export const purchaseSourceKinds = ["dailyRefresh", "fixedShelf", "cropSeed"] as const;
export const sourceNames = {
  dailyRefresh: m.daily_refresh,
  fixedShelf: m.fixed_shelf,
  cropSeed: m.seed_shelf,
} satisfies Record<PurchaseOfferSource["kind"], () => string>;

export function shopTabLabel({ name }: ShopTab) {
  return name.replace(/(?:\\n|\r?\n)+/g, " ").trim();
}

export function purchaseQuote(
  offers: readonly PurchaseOffer[],
  currency: PriceCurrency,
): PurchaseQuote {
  const { id, price, currencyItemId, note } = offers[0]!;
  const sources = new Map<string, PurchaseOfferSource>();
  for (const offer of offers) {
    for (const source of offer.sources ?? []) {
      const { kind, shopLevel, onDisplay, tabIds } = source;
      const key = JSON.stringify([kind, shopLevel, onDisplay, tabIds]);
      sources.set(key, source);
    }
  }
  return {
    id,
    price,
    currencyItemId,
    currency,
    note: note && offers.every((offer) => offer.note === note) ? note : undefined,
    sources: [...sources.values()],
  };
}

export function purchaseSourceLabels(
  shop: Shop,
  sources: readonly PurchaseOfferSource[],
): string[] {
  if (!sources.length) return [];
  const lines: string[] = [];
  for (const kind of purchaseSourceKinds) {
    const locations = new Map<string, { source: PurchaseOfferSource; levels: Set<number> }>();
    for (const source of sources) {
      if (source.kind !== kind) continue;
      const key = JSON.stringify([source.onDisplay, source.tabIds]);
      const location = locations.get(key) ?? { source, levels: new Set<number>() };
      location.levels.add(source.shopLevel);
      locations.set(key, location);
    }
    for (const { source, levels } of locations.values()) {
      const position = source.onDisplay
        ? m.in_store_display()
        : shop.tabs
            ?.filter(({ id }) => source.tabIds.includes(id))
            .map(shopTabLabel)
            .join(m.list_separator());
      const ordered = [...levels].sort((a, b) => a - b);
      const first = ordered[0]!;
      const last = ordered.at(-1)!;
      const level =
        ordered.length > 1 && last - first + 1 === ordered.length
          ? `${first}–${last}`
          : ordered.join(m.list_separator());
      lines.push(
        [sourceNames[kind](), m.number_level({ level }), position].filter(Boolean).join(" · "),
      );
    }
  }
  return lines;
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

export type ShopSellQuote = {
  shop: Shop;
  price: SellDisplayPrice;
  currency: PriceCurrency;
};

export function itemSellQuotes(
  records: readonly SellPrice[],
  id: number,
  shops: readonly Shop[],
  items: readonly Item[],
  image: ResolveImage,
): ShopSellQuote[] {
  return indexItemSellQuotes(records, new Set([id]), shops, items, image).get(id) ?? [];
}

export function indexItemSellQuotes(
  records: readonly SellPrice[],
  ids: ReadonlySet<number>,
  shops: readonly Shop[],
  items: readonly Item[],
  image: ResolveImage,
) {
  const quotes = new Map<number, ShopSellQuote[]>();
  const selected = records.filter(({ itemId }) => ids.has(itemId));
  if (!selected.length) return quotes;
  const shopsById = new Map(shops.map((shop) => [shop.id, shop]));
  const itemsById = new Map(items.map((item) => [item.id, item]));
  const presentSellPrice = createSellPricePresenter(records);
  for (const { itemId, shopId, currencyItemId, price } of selected) {
    const shop = shopsById.get(shopId);
    const currency = itemsById.get(currencyItemId);
    if (!shop || !currency) continue;
    const row = {
      shop,
      price: presentSellPrice(price, itemsById.get(itemId)),
      currency: priceCurrency(currency, image),
    };
    const group = quotes.get(itemId);
    if (group) group.push(row);
    else quotes.set(itemId, [row]);
  }
  return quotes;
}
