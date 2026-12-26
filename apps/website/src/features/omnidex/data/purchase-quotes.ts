import type { createImageResolver } from "@loomix/schema/assets";
import type { Catalog, Shop } from "@loomix/schema/catalog";
import { createCatalogIndex } from "@loomix/schema/catalog";
import {
  formatPurchasePrice,
  groupOffers,
  listedPurchaseOffers,
  priceCurrency,
  purchasePriceKey,
  purchaseQuote,
  type PurchaseQuote,
} from "@/features/shops/quotes";
import { indexListedItems } from "./listed-items";

type IndexedPurchaseQuote = PurchaseQuote & {
  priceLabel: string;
};

export interface ShopPurchaseQuotes extends Shop {
  prices: IndexedPurchaseQuote[];
}

export function hasMarketLink({ id, prices }: ShopPurchaseQuotes) {
  return (
    id === "glennsGoods" &&
    prices.some(({ sources }) => sources.some(({ kind }) => kind === "dailyRefresh"))
  );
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
      const prices = Array.from(groupOffers(shopOffers, purchasePriceKey).values(), (quotes) => {
        const { currencyItemId, price } = quotes[0]!;
        const currency = priceCurrency(currencies.get(currencyItemId)!, image);
        const quote = purchaseQuote(quotes, currency);
        return {
          ...quote,
          priceLabel: formatPurchasePrice(price, currency.name),
          note: quote.note ?? null,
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
