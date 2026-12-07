import { stripSearchParams } from "@tanstack/react-router";
import { createNameMatcher } from "@/features/name-search/matcher";
import { z } from "zod";
import type { PriceData, PriceRow } from "./data";

export const priceViews = ["recycle", "buy"] as const;
export const priceDirections = ["asc", "desc"] as const;
export const gelianSorts = [
  { sort: "gelian:base", label: "基础金额" },
  { sort: "gelian:1", label: "1 星" },
  { sort: "gelian:2", label: "2 星" },
  { sort: "gelian:3", label: "3 星" },
] as const;

const recycleSort = z.enum(["wardrobe", "gelian:base", "gelian:1", "gelian:2", "gelian:3"]);
const purchaseSort = z.templateLiteral(["purchase:", z.uint32().positive()]);
const priceSort = z.union([z.literal("name"), recycleSort, purchaseSort]);

export type PriceView = (typeof priceViews)[number];
export type PriceDirection = (typeof priceDirections)[number];
export type PriceSort = z.output<typeof priceSort>;

export function purchaseSortKey(id: number): `purchase:${number}` {
  return `purchase:${id}`;
}

export const priceSearchSchema = z
  .object({
    view: z.enum(priceViews).optional().catch(undefined),
    q: z
      .union([z.string(), z.number().transform(String)])
      .optional()
      .catch(undefined),
    item: z.uint32().positive().optional().catch(undefined),
    sort: z.string().optional().catch(""),
    direction: z.enum(priceDirections).optional().catch(undefined),
  })
  .transform(({ view = "recycle", q = "", item, sort = "name", direction = "asc" }) => {
    const parsed = priceSort.safeParse(sort);
    const valid =
      parsed.success &&
      (sort === "name" || (view === "buy" ? purchaseSort : recycleSort).safeParse(sort).success);
    return {
      view,
      q,
      item,
      sort: valid ? parsed.data : "name",
      direction: valid ? direction : "asc",
    } as const;
  });

export type PriceSearch = z.output<typeof priceSearchSchema>;
export const compactPriceSearch = stripSearchParams<PriceSearch>(priceSearchSchema.parse({}));

export function switchPriceView(search: PriceSearch, view: PriceView): PriceSearch {
  return { ...search, view, sort: "name", direction: "asc" };
}

function purchaseCurrencyId(sort: PriceSort) {
  return sort.startsWith("purchase:") ? Number(sort.slice("purchase:".length)) : undefined;
}

export function resolvePriceSearch(data: PriceData, search: PriceSearch): PriceSearch {
  const currencyId = purchaseCurrencyId(search.sort);
  const item = search.item !== undefined && data.items.has(search.item) ? search.item : undefined;
  return currencyId !== undefined && !data.fixedCurrencies.has(currencyId)
    ? { ...search, item, sort: "name", direction: "asc" }
    : { ...search, item };
}

function sortAmount(row: PriceRow, sort: PriceSort) {
  if ("minimumByCurrency" in row) {
    const id = purchaseCurrencyId(sort);
    return id === undefined ? undefined : row.minimumByCurrency.get(id);
  }
  if (sort === "wardrobe") return row.recycle.neighborWardrobe;
  const price = row.recycle.gelian;
  if (sort === "gelian:base" && price?.kind === "base") return price.amount;
  if (price?.kind === "creatureStars" && sort.startsWith("gelian:")) {
    return price.amounts[Number(sort.slice("gelian:".length)) - 1];
  }
}

const byName = new Intl.Collator("zh-CN-u-co-pinyin", { numeric: true });

export function queryPrices(data: PriceData, search: PriceSearch) {
  const rows = search.view === "buy" ? data.purchase : data.recycle;
  const matchName = createNameMatcher(search.q);
  const direction = search.direction === "asc" ? 1 : -1;
  const cmpName = (left: PriceRow, right: PriceRow) => byName.compare(left.name, right.name);

  if (search.item !== undefined) {
    const row = rows.get(search.item);
    return row && matchName(row.name) ? [row] : [];
  }

  if (search.sort === "name") {
    return Array.from<PriceRow>(rows.values())
      .filter((row) => matchName(row.name))
      .sort((left, right) => direction * cmpName(left, right) || left.id - right.id);
  }

  return Array.from<PriceRow>(rows.values())
    .filter((row) => matchName(row.name))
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
