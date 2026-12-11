import type { PriceCurrency, ShopRecycleQuote } from "@/features/shops/quotes";
import type { RecycleDisplayPrice } from "@/features/shops/recycle-price";

export type IngredientRecycleQuotes = Partial<Record<number, ShopRecycleQuote>>;

export type IngredientRecyclePrices = {
  shop: Pick<ShopRecycleQuote["shop"], "id" | "name">;
  currencies: PriceCurrency[];
  byItem: Partial<Record<number, { currencyIndex: number; price: RecycleDisplayPrice }>>;
};

export function compactIngredientRecyclePrices(
  quotes: IngredientRecycleQuotes,
): IngredientRecyclePrices | undefined {
  const currencies: PriceCurrency[] = [];
  const currencyIndexes = new Map<string, number>();
  const byItem: IngredientRecyclePrices["byItem"] = {};
  let shop: IngredientRecyclePrices["shop"] | undefined;
  for (const [itemId, quote] of Object.entries(quotes)) {
    if (!quote) continue;
    shop ??= { id: quote.shop.id, name: quote.shop.name };
    const { currency, price } = quote;
    const key = JSON.stringify([currency.name, currency.image]);
    let currencyIndex = currencyIndexes.get(key);
    if (currencyIndex === undefined) {
      currencyIndex = currencies.length;
      currencies.push(currency);
      currencyIndexes.set(key, currencyIndex);
    }
    byItem[Number(itemId)] = { currencyIndex, price };
  }
  return shop && { shop, currencies, byItem };
}
