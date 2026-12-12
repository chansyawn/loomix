import type { PriceCurrency, ShopSellQuote } from "@/features/shops/quotes";
import type { SellDisplayPrice } from "@/features/shops/sell-price";

export type IngredientSellQuotes = Partial<Record<number, ShopSellQuote>>;

export type IngredientSellPrices = {
  shop: Pick<ShopSellQuote["shop"], "id" | "name">;
  currencies: PriceCurrency[];
  byItem: Partial<Record<number, { currencyIndex: number; price: SellDisplayPrice }>>;
};

export function compactIngredientSellPrices(
  quotes: IngredientSellQuotes,
): IngredientSellPrices | undefined {
  const currencies: PriceCurrency[] = [];
  const currencyIndexes = new Map<string, number>();
  const byItem: IngredientSellPrices["byItem"] = {};
  let shop: IngredientSellPrices["shop"] | undefined;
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
