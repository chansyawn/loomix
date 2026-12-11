import { getLocale } from "@/paraglide/runtime.js";
import { filterValues, withOptionIcons } from "../filter-types";
import { createNameMatcher } from "@/features/name-search/matcher";
import { indexMembership } from "../data/membership";
import type { FilterGroup as ListFilterGroup } from "@/features/omnidex/filter-panel";
import { qualityNames } from "@/features/omnidex/quality";
import {
  dishIngredientTagCounts,
  ingredientFilterGroups as buildIngredientFilterGroups,
  ingredientSelectedIds,
  ingredientTagMatcher,
  normalizeIngredientSelection,
} from "../ingredients/tag-filter";
import type { DishesBrowserData, DishesTab } from "./data";
import { restoreIngredientTags } from "../ingredients/model";
import { dishUnlockLabel, effectValues } from "./presentation";
import { missing, ungrouped } from "./search";
import type { FilterKey, DishView as View, ViewQuery } from "./search";

export type FilterGroup = ListFilterGroup<FilterKey>;

function optionList(normalized: string[]) {
  return [...new Set(normalized)]
    .sort((a, b) => (a === missing ? 1 : b === missing ? -1 : a.localeCompare(b, getLocale())))
    .map((value) => ({ value, label: value === missing ? "未提供" : value }));
}

function options(values: (string | null)[]) {
  return optionList(values.map((value) => value || missing));
}

function multiOptions(values: (string[] | null)[]) {
  return optionList(values.flatMap((value) => (value?.length ? value : [missing])));
}

export function dishFacets(
  data: Pick<
    DishesBrowserData,
    "items" | "series" | "difficultyIcons" | "cookwareIcons" | "effectIcons"
  >,
  view: View,
): DishesTab<"items">["facets"] {
  const rows = view === "items" ? data.items : data.series;
  const missingQuality = rows.some((row) => row.quality === null);
  const qualities = qualityNames
    .map((label, value) => ({ value: String(value), label }))
    .concat(missingQuality ? [{ value: missing, label: "未提供" }] : []);
  if (view === "series") return [{ key: "qualities", label: "品阶", options: qualities }];

  return [
    {
      key: "difficulties",
      label: "难度",
      options: withOptionIcons(
        options(data.items.map((row) => row.difficulty)),
        data.difficultyIcons,
      ),
    },
    {
      key: "difficultyRequirements",
      label: "解锁条件",
      options: options(data.items.flatMap((row) => dishUnlockLabel(row) ?? [])),
      fullWidth: true,
    },
    {
      key: "tastes",
      label: "口味",
      options: multiOptions(data.items.map((row) => row.tastes)),
    },
    {
      key: "galaxyFlavors",
      label: "星系风味",
      options: multiOptions(data.items.map((row) => row.galaxyFlavor)),
      fullWidth: true,
    },
    {
      key: "cookwares",
      label: "炊具",
      options: withOptionIcons(options(data.items.map((row) => row.cookware)), data.cookwareIcons),
    },
    {
      key: "effects",
      label: "效果",
      options: withOptionIcons(
        multiOptions(
          data.items.map((row) => {
            const values = effectValues(row);
            return values.length > 0 ? values : null;
          }),
        ),
        data.effectIcons,
      ),
      fullWidth: true,
    },
    { key: "qualities", label: "品阶", options: qualities },
    {
      key: "series",
      label: "所属系列",
      options: data.series
        .filter((group) => group.dishIds !== null)
        .map((group) => ({ value: String(group.id), label: group.name }))
        .concat(
          data.series.every((group) => group.dishIds !== null)
            ? [{ value: ungrouped, label: "未归入系列" }]
            : [],
        ),
      fullWidth: true,
    },
  ];
}

function matches(selected: string[], values: string[]): boolean {
  return selected.length === 0 || selected.some((value) => values.includes(value));
}

function sortDishes<T extends { name: string; quality: number | null }>(
  rows: T[],
  sort: ViewQuery["sort"],
) {
  if (sort === "original") return rows;
  const direction = sort.endsWith("desc") ? -1 : 1;
  return rows.sort((a, b) => {
    if (sort.startsWith("name")) return direction * a.name.localeCompare(b.name, getLocale());
    if (a.quality === null) return b.quality === null ? 0 : 1;
    if (b.quality === null) return -1;
    return direction * (a.quality - b.quality);
  });
}

export function queryDishes(data: DishesTab<View>, query: ViewQuery) {
  const matchesName = createNameMatcher(query.q);
  const matchesRow = (row: (typeof data.rows)[number]) =>
    matchesName(row.name) &&
    matches(query.qualities, [row.quality === null ? missing : String(row.quality)]);
  if (data.view === "series") {
    const rows = data.rows.filter(matchesRow);
    return { rows: sortDishes(rows, query.sort), total: rows.length, groups: data.facets, query };
  }
  const memberships = indexMembership(data.series, (group) => group.dishIds);
  const membershipDataComplete = data.series.every((group) => group.dishIds !== null);
  const baseFiltered = data.rows.filter(
    (row) =>
      matchesRow(row) &&
      matches(query.difficulties, [row.difficulty || missing]) &&
      matches(query.difficultyRequirements, row.unlockLabel === null ? [] : [row.unlockLabel]) &&
      matches(query.tastes, row.tastes?.length ? row.tastes : [missing]) &&
      matches(query.galaxyFlavors, filterValues(row.galaxyFlavor, missing)) &&
      matches(query.cookwares, [row.cookware || missing]) &&
      matches(query.effects, row.effectLabels.length > 0 ? row.effectLabels : [missing]) &&
      matches(
        query.series,
        memberships.get(row.id)?.map((group) => String(group.id)) ??
          (membershipDataComplete ? [ungrouped] : []),
      ),
  );
  const tagSource = restoreIngredientTags(data.ingredientTags);
  const candidatesById = new Map(data.ingredientCandidates);
  const selection = normalizeIngredientSelection(tagSource, query);
  const ingredientTagCounts = dishIngredientTagCounts(tagSource, candidatesById, baseFiltered);
  const matchesIngredientTags = ingredientTagMatcher(tagSource, selection);
  const rows = ingredientSelectedIds(selection).length
    ? baseFiltered.filter(({ id }) => (candidatesById.get(id) ?? []).some(matchesIngredientTags))
    : baseFiltered;
  const groups: FilterGroup[] = [
    ...buildIngredientFilterGroups(tagSource, ingredientTagCounts),
    ...data.facets,
  ];
  return {
    rows: sortDishes(rows, query.sort),
    total: rows.length,
    groups,
    query: { ...query, ...selection },
  };
}
