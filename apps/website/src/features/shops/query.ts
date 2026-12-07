import { stripSearchParams } from "@tanstack/react-router";
import { createNameMatcher } from "@/features/name-search/matcher";
import { categoryNames, type CatalogCategory } from "@/features/omnidex/category";
import { z } from "zod";
import type { ShopPrices, ShopRow } from "./data";
import type { PriceCurrency } from "./quotes";

export const priceDirections = ["asc", "desc"] as const;
const baseRecycleSort = "recycle:base" as const;
const purchaseSort = z.templateLiteral(["purchase:", z.uint32().positive()]);
const priceSort = z.union([z.enum(["name", baseRecycleSort]), purchaseSort]);
const categories = Object.keys(categoryNames) as CatalogCategory[];
const purchaseQuotes = [{ value: "purchase", label: "有购买报价" }] as const;
const wearers = [
  { value: "player", label: "玩家款" },
  { value: "neighbor", label: "友邻款" },
] as const;
const byName = new Intl.Collator("zh-CN-u-co-pinyin", { numeric: true });

export type PriceDirection = (typeof priceDirections)[number];
export type PriceSort = z.output<typeof priceSort>;
export type PriceSortOption = { sort: PriceSort; label: string; currency?: PriceCurrency };

export const shopSearchSchema = z
  .object({
    q: z
      .union([z.string(), z.number().transform(String)])
      .optional()
      .catch(undefined),
    item: z.uint32().positive().optional().catch(undefined),
    category: z.string().optional().catch(undefined),
    quote: z.enum(["", "purchase"]).optional().catch(undefined),
    wearer: z.enum(["", "player", "neighbor"]).optional().catch(undefined),
    sort: z.string().optional().catch(""),
    direction: z.enum(priceDirections).optional().catch(undefined),
  })
  .transform(
    ({
      q = "",
      item,
      category = "",
      quote = "",
      wearer = "",
      sort = "name",
      direction = "asc",
    }) => {
      const parsed = priceSort.safeParse(sort);
      return {
        q,
        item,
        category,
        quote,
        wearer,
        sort: parsed.success ? parsed.data : "name",
        direction: parsed.success ? direction : "asc",
      } as const;
    },
  );

export type ShopSearch = z.output<typeof shopSearchSchema>;
export type ShopFilterSelection = Pick<ShopSearch, "category" | "quote" | "wearer">;
export const compactShopSearch = stripSearchParams<ShopSearch>(shopSearchSchema.parse({}));

export function shopFilterOptions(data: ShopPrices) {
  const { id } = data.shop;
  if (id === "neighborWardrobe") {
    const availableCategories = new Set<string>();
    for (const { clothing } of data.rows.values()) {
      if (clothing?.category) availableCategories.add(clothing.category);
    }
    return {
      categoryLabel: "服饰类别",
      categories: Array.from(availableCategories)
        .sort(byName.compare)
        .map((value) => ({ value, label: value })),
      quotes: [],
      wearers,
    };
  }
  const categoryLabel = "物品类别";
  if (id !== "glennsGoods") return { categoryLabel, categories: [], quotes: [], wearers: [] };

  const availableCategories = new Set<CatalogCategory>();
  let purchaseCount = 0;
  for (const row of data.rows.values()) {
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
    quotes: purchaseCount > 0 && purchaseCount < data.rows.size ? purchaseQuotes : [],
    wearers: [],
  };
}

export function shopSortOptions(data: ShopPrices) {
  const purchase = Array.from(data.fixedCurrencies, ([id, currency]): PriceSortOption => ({
    sort: `purchase:${id}`,
    label: currency.name,
    currency,
  }));
  const recycle =
    data.recycleKinds.has("base") || data.recycleKinds.has("creatureStars")
      ? baseRecycleSort
      : undefined;
  return { purchase, recycle };
}

export function resolveShopSearch(
  search: ShopSearch,
  options: ReturnType<typeof shopSortOptions>,
  filters: ReturnType<typeof shopFilterOptions>,
): ShopSearch {
  const validSort =
    search.sort === "name" ||
    search.sort === options.recycle ||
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

function sortAmount(row: ShopRow, sort: PriceSort) {
  if (sort.startsWith("purchase:"))
    return row.minimumByCurrency.get(Number(sort.slice("purchase:".length)));
  const price = row.recycle?.price;
  if (price?.kind === "creatureStars") return price.amounts[0];
  if (price?.kind === "base") return price.amount;
}

export function queryShopPrices(data: ShopPrices, search: ShopSearch) {
  if (search.item !== undefined) {
    const row = data.rows.get(search.item);
    return row ? [row] : [];
  }
  const matchName = createNameMatcher(search.q);
  const wardrobe = data.shop.id === "neighborWardrobe";
  const direction = search.direction === "asc" ? 1 : -1;
  const cmpName = (left: ShopRow, right: ShopRow) => byName.compare(left.name, right.name);
  const rows = Array.from(data.rows.values()).filter(
    (row) =>
      matchName(row.name) &&
      (!search.category ||
        (wardrobe ? row.clothing?.category : row.category) === search.category) &&
      (search.quote !== "purchase" || row.purchase.length > 0) &&
      (!search.wearer || row.clothing?.wearer === search.wearer),
  );
  if (search.sort === "name") {
    return rows.sort((left, right) => direction * cmpName(left, right) || left.id - right.id);
  }
  return rows
    .map((row) => ({ row, amount: sortAmount(row, search.sort) }))
    .sort((left, right) => {
      const amountOrder =
        left.amount !== undefined && right.amount !== undefined
          ? direction * (left.amount - right.amount)
          : Number(left.amount === undefined) - Number(right.amount === undefined);
      return amountOrder || cmpName(left.row, right.row) || left.row.id - right.row.id;
    })
    .map(({ row }) => row);
}
