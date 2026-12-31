import { searchTerm } from "@/features/wiki-pages/list-page/search";
import { m } from "@/paraglide/messages.js";
import { sortBy } from "@/features/wiki-pages/list-page/sort";
import { stripSearchParams } from "@tanstack/react-router";
import { createNameMatcher } from "@/features/name-search/matcher";
import { createFilterCounter } from "@/features/omnidex/filters/filter-counts";
import { categoryNames, type OmnidexCategory } from "@/features/omnidex/category";
import { z } from "zod";
import type { PurchaseOfferSource, ShopId } from "@loomix/schema/catalog";
import { shopMarketCategory } from "@/features/market/format";
import type { ShopItem } from "@loomix/schema/market";
import { defaultShopId } from "./location";
import type { ShopView, ShopRow } from "./data";
import {
  purchaseSourceKinds,
  shopTabLabel,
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

const searchFields = z.object({
  view: z.literal("crops").optional().catch(undefined),
  crop: z.uint32().positive().optional().catch(undefined),
  page: z.int().min(2).max(10000).optional().catch(undefined),
  codes: z.literal(true).optional().catch(undefined),
  priceOrder: z.literal("asc").optional().catch(undefined),
  market: z.enum(["posted", "coded"]).optional().catch(undefined),
  q: searchTerm,
  category: z.string().catch("").default(""),
  quote: z
    .enum(["", "purchase", ...purchaseSourceKinds])
    .catch("")
    .default("")
    // 旧货架链接保留购买意图，避免套用界面中无法解除的条件。
    .transform((quote) => (quote === "fixedShelf" || quote === "cropSeed" ? "purchase" : quote)),
  position: z.string().catch("").default(""),
  wearer: z.enum(["", "player", "neighbor"]).catch("").default(""),
  sort: z.string().catch("").default("name"),
  direction: z.enum(priceDirections).catch("asc").default("asc"),
});
export type ShopSearch = Omit<z.output<typeof searchFields>, "sort"> & { sort: PriceSort };
export const shopSearchSchema = searchFields.transform(
  ({ view, crop, page, codes, priceOrder, market, sort, direction, ...filters }): ShopSearch => {
    const parsed = priceSort.safeParse(sort);
    if (view)
      return {
        view,
        market: undefined,
        crop,
        page,
        codes,
        priceOrder,
        q: "",
        category: "",
        quote: "",
        position: "",
        wearer: "",
        sort: "name",
        direction: "asc",
      } as const;
    return {
      ...filters,
      view: undefined,
      crop: undefined,
      codes: undefined,
      priceOrder: undefined,
      page: undefined,
      market,
      sort: parsed.success ? parsed.data : "name",
      direction: parsed.success ? direction : "asc",
    } as const;
  },
);

export type ShopFilterSelection = Pick<
  ShopSearch,
  "category" | "quote" | "position" | "wearer" | "market"
>;
export function shopMarketFilters() {
  return [
    { value: "posted", label: m.market_with_quotes() },
    { value: "coded", label: m.market_only_code() },
  ] as const;
}
export const compactShopSearch = stripSearchParams<ShopSearch>(shopSearchSchema.parse({}));

export function shopFilterFields(id: ShopId | undefined): (keyof ShopFilterSelection)[] {
  if (id === "neighborWardrobe") return ["category", "wearer"];
  if (id === "glennsGoods") return ["category", "quote", "position", "market"];
  return [];
}

export function selectedShopQuote({ quote, position }: ShopFilterSelection) {
  // 位置隐含有购入价，仅用于单选组回显，移除位置后恢复原来的范围。
  return quote || (position ? "purchase" : "");
}

export function shopQuoteChange(quote: ShopFilterSelection["quote"]): Partial<ShopFilterSelection> {
  return quote ? { quote } : { quote, position: "" };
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
      wearers,
    };
  }
  const categoryLabel = m.item_category();
  if (!fields.includes("quote"))
    return { categoryLabel, categories: [], quotes: [], positions: [], wearers: [] };

  const availableCategories = new Set<OmnidexCategory>();
  const availablePositions = new Set<string>();
  let hasDailyRefresh = false;
  for (const row of data.rowsByItemId.values()) {
    availableCategories.add(row.category);
    for (const quote of row.purchase) {
      for (const source of quote.sources) {
        if (source.kind === "dailyRefresh") hasDailyRefresh = true;
        for (const position of shopPositions(source)) availablePositions.add(position);
      }
    }
  }
  const quotes = [];
  if (data.hasPurchase) quotes.push({ value: "purchase" as const, label: m.has_price() });
  if (hasDailyRefresh) quotes.push({ value: "dailyRefresh" as const, label: m.daily_refresh() });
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
    quotes,
    positions: positions.filter(({ value }) => availablePositions.has(value)),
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

export function queryShopPrices(
  data: ShopView,
  search: ShopSearch,
  marketItems?: ReadonlyMap<number, Pick<ShopItem, "publisherCount" | "withCodeCount">>,
) {
  const matchName = createNameMatcher(search.q);
  const wardrobe = data.shop.id === "neighborWardrobe";
  const counter = createFilterCounter({
    category: [search.category],
    quote: [search.quote],
    position: [search.position],
    wearer: [search.wearer],
    market: [data.shop.id === defaultShopId ? (search.market ?? "") : ""],
  });
  const counts = {
    category: counter.countsFor("category"),
    quote: counter.countsFor("quote"),
    position: counter.countsFor("position"),
    wearer: counter.countsFor("wearer"),
    market: counter.countsFor("market"),
  };
  const rows: ShopRow[] = [];
  let allItems = 0;
  for (const row of data.rowsByItemId.values()) {
    if (!matchName(row)) continue;
    const category = wardrobe ? row.clothing?.category?.value : row.category;
    const offered = marketItems && shopMarketCategory(row) ? marketItems.get(row.id) : undefined;
    const item = {
      market: offered?.publisherCount
        ? offered.withCodeCount
          ? ["", "posted", "coded"]
          : ["", "posted"]
        : [""],
      category: category ? ["", category] : [""],
      wearer: row.clothing ? ["", row.clothing.wearer] : [""],
    };
    // 查看范围的「全部」会同时清除位置，按物品自身的条件计数。
    if (counter.matches(item, false)) allItems++;
    const base = {
      ...item,
      quote: row.purchase.length ? ["", "purchase"] : [""],
      position: [""],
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
          quote: source.kind === "dailyRefresh" ? ["", "purchase", "dailyRefresh"] : base.quote,
          position: ["", ...shopPositions(source)],
        }),
      );
      if (sources.length)
        purchase.push(sources.length === quote.sources.length ? quote : { ...quote, sources });
    }
    if (purchase.length) rows.push({ ...row, purchase });
  }
  counts.quote.set("", allItems);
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
