import type { createImageResolver } from "@loomix/schema/assets";
import type { Item, ListedItem, PurchaseOffer, RecyclePrice, Shop } from "@loomix/schema/catalog";

export type ResolveImage = ReturnType<typeof createImageResolver>;
export type PriceCurrency = { name: string; image: string | null };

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

export type ShopRecycleQuote = {
  shop: Shop;
  price: RecyclePrice["price"];
  currency: PriceCurrency;
};

export function itemRecycleQuotes(
  records: readonly RecyclePrice[],
  id: number,
  shops: readonly Shop[],
  items: readonly Item[],
  image: ResolveImage,
): ShopRecycleQuote[] {
  return records.flatMap(({ itemId, shopId, currencyItemId, price }) => {
    if (itemId !== id) return [];
    const shop = shops.find(({ id }) => id === shopId);
    const currency = items.find(({ id }) => id === currencyItemId);
    return shop && currency ? [{ shop, price, currency: priceCurrency(currency, image) }] : [];
  });
}
