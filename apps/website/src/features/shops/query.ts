import { searchTerm } from "@/features/wiki-pages/list-page/search";
import { m } from "@/paraglide/messages.js";
import { sortBy } from "@/features/wiki-pages/list-page/sort";
import { stripSearchParams } from "@tanstack/react-router";
import { createNameMatcher } from "@/features/name-search/matcher";
import { createFilterCounter } from "@/features/omnidex/filters/filter-counts";
import { categoryNames, type OmnidexCategory } from "@/features/omnidex/category";
import { z } from "zod";
import type { ShopId } from "@loomix/schema/catalog";
import type { ShopView, ShopRow } from "./data";
import type { PriceCurrency } from "./quotes";
import { sellSortAmount } from "./sell-price";

export const priceDirections = ["asc", "desc"] as const;
const sellSort = "sell:base" as const;
const purchaseSort = z.templateLiteral(["purchase:", z.uint32().positive()]);
const priceSort = z.union([z.enum(["name", sellSort]), purchaseSort]);
const categories = Object.keys(categoryNames) as OmnidexCategory[];
const purchaseQuotes = [
  {
    value: "purchase",
    get label() {
      return m.has_price();
    },
  },
] as const;
const wearers = [
  {
    value: "player",
    get label() {
      return m.player_model();
    },
  },
  {
    value: "neighbor",
    get label() {
      return m.neighbor_model();
    },
  },
] as const;

export type PriceDirection = (typeof priceDirections)[number];
export type PriceSort = z.output<typeof priceSort>;
export type PriceSortOption = { sort: PriceSort; label: string; currency?: PriceCurrency };

export const shopSearchSchema = z
  .object({
    q: searchTerm,
    category: z.string().optional().catch(undefined),
    quote: z.enum(["", "purchase"]).optional().catch(undefined),
    wearer: z.enum(["", "player", "neighbor"]).optional().catch(undefined),
    sort: z.string().optional().catch(""),
    direction: z.enum(priceDirections).optional().catch(undefined),
  })
  .transform(({ q, category = "", quote = "", wearer = "", sort = "name", direction = "asc" }) => {
    const parsed = priceSort.safeParse(sort);
    return {
      q,
      category,
      quote,
      wearer,
      sort: parsed.success ? parsed.data : "name",
      direction: parsed.success ? direction : "asc",
    } as const;
  });

export type ShopSearch = z.output<typeof shopSearchSchema>;
export type ShopFilterSelection = Pick<ShopSearch, "category" | "quote" | "wearer">;
export const compactShopSearch = stripSearchParams<ShopSearch>(shopSearchSchema.parse({}));

export function shopFilterFields(id: ShopId | undefined): (keyof ShopFilterSelection)[] {
  if (id === "neighborWardrobe") return ["category", "wearer"];
  if (id === "glennsGoods") return ["category", "quote"];
  return [];
}

export function shopFilterOptions(data: ShopView) {
  const fields = shopFilterFields(data.shop.id);
  if (fields.includes("wearer")) {
    return {
      categoryLabel: m.clothing_category(),
      categories: sortBy(
        [
          ...new Map(
            Array.from(data.rowsByItemId.values()).flatMap(({ clothing }) => {
              if (!clothing?.category) return [];
              const { value, label } = clothing.category;
              return [
                [
                  value,
                  {
                    value,
                    label:
                      wearers.find((option) => option.value === clothing.wearer)!.label +
                      " · " +
                      label,
                  },
                ] as const,
              ];
            }),
          ).values(),
        ],
        (option) => option.label,
        false,
      ),
      quotes: [],
      wearers,
    };
  }
  const categoryLabel = m.item_category();
  if (!fields.includes("quote")) return { categoryLabel, categories: [], quotes: [], wearers: [] };

  const availableCategories = new Set<OmnidexCategory>();
  let purchaseCount = 0;
  for (const row of data.rowsByItemId.values()) {
    availableCategories.add(row.category);
    if (row.purchase.length) purchaseCount++;
  }
  return {
    categoryLabel,
    categories:
      availableCategories.size > 1
        ? categories
            .filter((category) => availableCategories.has(category))
            .map((value) => ({ value, label: categoryNames[value] }))
        : [],
    quotes: purchaseCount > 0 && purchaseCount < data.rowsByItemId.size ? purchaseQuotes : [],
    wearers: [],
  };
}

export function shopSortOptions(data: ShopView) {
  const purchase = Array.from(data.purchaseCurrencies, ([id, currency]): PriceSortOption => ({
    sort: `purchase:${id}`,
    label: currency.name,
    currency,
  }));
  const sell = data.sortableSellKinds.size ? sellSort : undefined;
  return { purchase, sell };
}

export function resolveShopSearch(
  search: ShopSearch,
  options: ReturnType<typeof shopSortOptions>,
  filters: ReturnType<typeof shopFilterOptions>,
): ShopSearch {
  const validSort =
    search.sort === "name" ||
    search.sort === options.sell ||
    options.purchase.some(({ sort }) => sort === search.sort);
  return {
    ...search,
    category: filters.categories.some(({ value }) => value === search.category)
      ? search.category
      : "",
    quote: filters.quotes.some(({ value }) => value === search.quote) ? search.quote : "",
    wearer: filters.wearers.some(({ value }) => value === search.wearer) ? search.wearer : "",
    sort: validSort ? search.sort : "name",
    direction: validSort ? search.direction : "asc",
  };
}

function sortAmount(row: ShopRow, sort: PriceSort, bound: "min" | "max") {
  if (sort.startsWith("purchase:")) {
    return row.purchaseRangesByCurrency?.get(Number(sort.slice("purchase:".length)))?.[bound];
  }
  return sellSortAmount(row.sell?.price, bound);
}

export function queryShopPrices(data: ShopView, search: ShopSearch) {
  const matchName = createNameMatcher(search.q);
  const wardrobe = data.shop.id === "neighborWardrobe";
  const counter = createFilterCounter({
    category: [search.category],
    quote: [search.quote],
    wearer: [search.wearer],
  });
  const counts = {
    category: counter.countsFor("category"),
    quote: counter.countsFor("quote"),
    wearer: counter.countsFor("wearer"),
  };
  const rows = Array.from(data.rowsByItemId.values()).filter((row) => {
    if (!matchName(row)) return false;
    const category = wardrobe ? row.clothing?.category?.value : row.category;
    return counter.matches({
      category: category ? ["", category] : [""],
      quote: row.purchase.length ? ["", "purchase"] : [""],
      wearer: row.clothing ? ["", row.clothing.wearer] : [""],
    });
  });
  const descending = search.direction === "desc";
  return {
    counts,
    rows: sortBy(
      rows,
      (row) =>
        search.sort === "name"
          ? row.name
          : sortAmount(row, search.sort, descending ? "max" : "min"),
      descending,
    ),
  };
}
