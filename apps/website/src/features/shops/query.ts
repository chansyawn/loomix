import { stripSearchParams } from "@tanstack/react-router";
import { createNameMatcher } from "@/features/name-search/matcher";
import { z } from "zod";
import type { ShopPrices, ShopRow } from "./data";

export const priceDirections = ["asc", "desc"] as const;
const baseRecycleSort = { sort: "recycle:base", label: "基础金额" } as const;
const starRecycleSorts = [
  { sort: "recycle:1", label: "1 星" },
  { sort: "recycle:2", label: "2 星" },
  { sort: "recycle:3", label: "3 星" },
] as const;
const recycleSort = z.enum(["recycle:base", "recycle:1", "recycle:2", "recycle:3"]);
const purchaseSort = z.templateLiteral(["purchase:", z.uint32().positive()]);
const priceSort = z.union([z.literal("name"), recycleSort, purchaseSort]);

export type PriceDirection = (typeof priceDirections)[number];
export type PriceSort = z.output<typeof priceSort>;
export type PriceSortOption = { sort: PriceSort; label: string };

export const shopSearchSchema = z
  .object({
    q: z
      .union([z.string(), z.number().transform(String)])
      .optional()
      .catch(undefined),
    item: z.uint32().positive().optional().catch(undefined),
    sort: z.string().optional().catch(""),
    direction: z.enum(priceDirections).optional().catch(undefined),
  })
  .transform(({ q = "", item, sort = "name", direction = "asc" }) => {
    const parsed = priceSort.safeParse(sort);
    return {
      q,
      item,
      sort: parsed.success ? parsed.data : "name",
      direction: parsed.success ? direction : "asc",
    } as const;
  });

export type ShopSearch = z.output<typeof shopSearchSchema>;
export const compactShopSearch = stripSearchParams<ShopSearch>(shopSearchSchema.parse({}));

export function shopSortOptions(data: ShopPrices) {
  const purchase = Array.from(data.fixedCurrencies, ([id, currency]): PriceSortOption => ({
    sort: `purchase:${id}`,
    label: currency.name,
  }));
  const recycle: PriceSortOption[] = [
    ...(data.recycleKinds.has("base") ? [baseRecycleSort] : []),
    ...(data.recycleKinds.has("creatureStars") ? starRecycleSorts : []),
  ];
  return { purchase, recycle };
}

export function resolveShopSearch(search: ShopSearch, options: ReturnType<typeof shopSortOptions>) {
  return search.sort === "name" ||
    [...options.purchase, ...options.recycle].some(({ sort }) => sort === search.sort)
    ? search
    : ({ ...search, sort: "name", direction: "asc" } as const);
}

function sortAmount(row: ShopRow, sort: PriceSort) {
  if (sort.startsWith("purchase:"))
    return row.minimumByCurrency.get(Number(sort.slice("purchase:".length)));
  const price = row.recycle?.price;
  if (sort === "recycle:base") return price?.kind === "base" ? price.amount : undefined;
  if (price?.kind === "creatureStars" && sort.startsWith("recycle:"))
    return price.amounts[Number(sort.slice("recycle:".length)) - 1];
}

const byName = new Intl.Collator("zh-CN-u-co-pinyin", { numeric: true });

export function queryShopPrices(data: ShopPrices, search: ShopSearch) {
  if (search.item !== undefined) {
    const row = data.rows.get(search.item);
    return row ? [row] : [];
  }
  const matchName = createNameMatcher(search.q);
  const direction = search.direction === "asc" ? 1 : -1;
  const cmpName = (left: ShopRow, right: ShopRow) => byName.compare(left.name, right.name);
  const rows = Array.from(data.rows.values()).filter(({ name }) => matchName(name));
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
