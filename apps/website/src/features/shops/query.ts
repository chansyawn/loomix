import { filterId, searchTerm } from "@/features/wiki-pages/list-page/search";
import { m } from "@/paraglide/messages.js";
import { sortBy } from "@/features/wiki-pages/list-page/sort";
import { stripSearchParams } from "@tanstack/react-router";
import { createNameMatcher } from "@/features/name-search/matcher";
import { createFilterCounter } from "@/features/omnidex/filters/filter-counts";
import { categoryNames, type OmnidexCategory } from "@/features/omnidex/category";
import { z } from "zod";
import type { PurchaseOfferSource, ShopId } from "@loomix/schema/catalog";
import type { ShopView, ShopRow } from "./data";
import {
  purchaseSourceKinds,
  shopTabLabel,
  sourceNames,
  type PriceCurrency,
  type PurchaseQuote,
} from "./quotes";
import { sellSortAmount } from "./sell-price";

export const priceDirections = ["asc", "desc"] as const;
const sellSort = "sell:base" as const;
const purchaseSort = z.templateLiteral(["purchase:", z.uint32().positive()]);
const priceSort = z.union([z.enum(["name", sellSort]), purchaseSort]);
const categories = Object.keys(categoryNames) as OmnidexCategory[];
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
    category: z.string().catch("").default(""),
    quote: z
      .enum(["", "purchase", ...purchaseSourceKinds])
      .catch("")
      .default(""),
    position: z.string().catch("").default(""),
    level: filterId,
    wearer: z.enum(["", "player", "neighbor"]).catch("").default(""),
    sort: z.string().catch("").default("name"),
    direction: z.enum(priceDirections).catch("asc").default("asc"),
  })
  .transform(({ sort, direction, ...filters }) => {
    const parsed = priceSort.safeParse(sort);
    return {
      ...filters,
      sort: parsed.success ? parsed.data : "name",
      direction: parsed.success ? direction : "asc",
    } as const;
  });

export type ShopSearch = z.output<typeof shopSearchSchema>;
export type ShopFilterSelection = Pick<
  ShopSearch,
  "category" | "quote" | "position" | "level" | "wearer"
>;
export const compactShopSearch = stripSearchParams<ShopSearch>(shopSearchSchema.parse({}));

export function shopFilterFields(id: ShopId | undefined): (keyof ShopFilterSelection)[] {
  if (id === "neighborWardrobe") return ["category", "wearer"];
  if (id === "glennsGoods") return ["category", "quote", "position", "level"];
  return [];
}

function shopPositions(source: PurchaseOfferSource) {
  return source.onDisplay ? ["display"] : source.tabIds.map((id) => `tab-${id}`);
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
      positions: [],
      levels: [],
      wearers,
    };
  }
  const categoryLabel = m.item_category();
  if (!fields.includes("quote"))
    return { categoryLabel, categories: [], quotes: [], positions: [], levels: [], wearers: [] };

  const availableCategories = new Set<OmnidexCategory>();
  const availableKinds = new Set<PurchaseOfferSource["kind"]>();
  const availablePositions = new Set<string>();
  const levels = new Set<number>();
  let purchaseCount = 0;
  for (const row of data.rowsByItemId.values()) {
    availableCategories.add(row.category);
    if (row.purchase.length) purchaseCount++;
    for (const quote of row.purchase) {
      for (const source of quote.sources) {
        availableKinds.add(source.kind);
        levels.add(source.shopLevel);
        for (const position of shopPositions(source)) availablePositions.add(position);
      }
    }
  }
  const quotes = purchaseSourceKinds
    .filter((kind) => availableKinds.has(kind))
    .map((value) => ({ value, label: sourceNames[value]() }));
  const positions = [
    { value: "display", label: m.in_store_display() },
    ...(data.shop.tabs ?? []).map((tab) => ({ value: `tab-${tab.id}`, label: shopTabLabel(tab) })),
  ];
  return {
    categoryLabel,
    categories:
      availableCategories.size > 1
        ? categories
            .filter((category) => availableCategories.has(category))
            .map((value) => ({ value, label: categoryNames[value] }))
        : [],
    quotes:
      purchaseCount > 0 && purchaseCount < data.rowsByItemId.size
        ? [{ value: "purchase" as const, label: m.has_price() }, ...quotes]
        : quotes,
    positions: positions.filter(({ value }) => availablePositions.has(value)),
    levels: [...levels]
      .sort((a, b) => a - b)
      .map((level) => ({ value: String(level), label: m.number_level({ level }) })),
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
    position: filters.positions.some(({ value }) => value === search.position)
      ? search.position
      : "",
    level: filters.levels.some(({ value }) => Number(value) === search.level) ? search.level : null,
    wearer: filters.wearers.some(({ value }) => value === search.wearer) ? search.wearer : "",
    sort: validSort ? search.sort : "name",
    direction: validSort ? search.direction : "asc",
  };
}

function sortAmount(row: ShopRow, sort: PriceSort, bound: "min" | "max") {
  if (sort.startsWith("purchase:")) {
    const currency = Number(sort.slice("purchase:".length));
    let result: number | undefined;
    for (const { currencyItemId, price } of row.purchase) {
      if (currencyItemId !== currency) continue;
      for (const { amount } of price.kind === "fixed" ? [price] : price.entries) {
        result = result === undefined ? amount : Math[bound](result, amount);
      }
    }
    return result;
  }
  return sellSortAmount(row.sell?.price, bound);
}

export function queryShopPrices(data: ShopView, search: ShopSearch) {
  const matchName = createNameMatcher(search.q);
  const wardrobe = data.shop.id === "neighborWardrobe";
  const counter = createFilterCounter({
    category: [search.category],
    quote: [search.quote],
    position: [search.position],
    level: [String(search.level ?? "")],
    wearer: [search.wearer],
  });
  const counts = {
    category: counter.countsFor("category"),
    quote: counter.countsFor("quote"),
    position: counter.countsFor("position"),
    level: counter.countsFor("level"),
    wearer: counter.countsFor("wearer"),
  };
  const rows: ShopRow[] = [];
  for (const row of data.rowsByItemId.values()) {
    if (!matchName(row)) continue;
    const category = wardrobe ? row.clothing?.category?.value : row.category;
    const item = {
      category: category ? ["", category] : [""],
      wearer: row.clothing ? ["", row.clothing.wearer] : [""],
    };
    const base = {
      ...item,
      quote: row.purchase.length ? ["", "purchase"] : [""],
      position: [""],
      level: [""],
    };
    if (!row.purchase.length || data.shop.id !== "glennsGoods") {
      if (counter.matches(base)) rows.push(row);
      continue;
    }
    const matches = counter.forItem();
    const purchase: PurchaseQuote[] = [];
    for (const quote of row.purchase) {
      if (!quote.sources.length) {
        if (matches(base)) purchase.push(quote);
        continue;
      }
      const sources = quote.sources.filter((source) =>
        matches({
          ...item,
          quote: ["", "purchase", source.kind],
          position: ["", ...shopPositions(source)],
          level: ["", String(source.shopLevel)],
        }),
      );
      if (sources.length)
        purchase.push(sources.length === quote.sources.length ? quote : { ...quote, sources });
    }
    if (purchase.length) rows.push({ ...row, purchase });
  }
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
