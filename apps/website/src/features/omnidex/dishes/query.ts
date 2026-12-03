import { filterValues, withOptionIcons } from "../filter-types";
import { createNameMatcher } from "@/features/name-search/matcher";
import type { DishItem, DishSeries } from "./model.ts";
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
import type { IngredientTagCounts } from "../ingredients/tag-filter";
import type { DishesBrowserData } from "./data";
import { dishUnlockLabel, effectValues } from "./presentation";
import { missing, ungrouped } from "./search";
import type { FilterKey, DishView as View, ViewQuery } from "./search";

export type FilterGroup = ListFilterGroup<FilterKey>;

function optionList(normalized: string[]) {
  return [...new Set(normalized)]
    .sort((a, b) => (a === missing ? 1 : b === missing ? -1 : a.localeCompare(b, "zh-CN")))
    .map((value) => ({ value, label: value === missing ? "未提供" : value }));
}

function options(values: (string | null)[]) {
  return optionList(values.map((value) => value || missing));
}

function multiOptions(values: (string[] | null)[]) {
  return optionList(values.flatMap((value) => (value?.length ? value : [missing])));
}

export function filterGroups(
  data: DishesBrowserData,
  view: View = "items",
  ingredientTagCounts: IngredientTagCounts = new Map(),
): FilterGroup[] {
  const rows = view === "items" ? data.items : data.series;
  const missingQuality = rows.some((row) => row.quality === null);
  const qualities = qualityNames
    .map((label, value) => ({ value: String(value), label }))
    .concat(missingQuality ? [{ value: missing, label: "未提供" }] : []);
  if (view === "series") return [{ key: "qualities", label: "品阶", options: qualities }];

  return [
    ...buildIngredientFilterGroups(data.ingredients.tagSource, ingredientTagCounts),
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

export function queryDishes(data: DishesBrowserData, view: View, query: ViewQuery) {
  const memberships = indexMembership(data.series, (group) => group.dishIds);
  const membershipDataComplete = data.series.every((group) => group.dishIds !== null);
  const matchesName = createNameMatcher(query.q);
  const rows: (DishItem | DishSeries)[] = view === "items" ? data.items : data.series;
  const baseFiltered = rows.filter((row) => {
    if (
      !matchesName(row.name) ||
      !matches(query.qualities, [row.quality === null ? missing : String(row.quality)])
    )
      return false;
    if (!("difficulty" in row)) return true;
    const effects = effectValues(row);
    const unlock = dishUnlockLabel(row);
    return (
      matches(query.difficulties, [row.difficulty || missing]) &&
      matches(query.difficultyRequirements, unlock === null ? [] : [unlock]) &&
      matches(query.tastes, row.tastes?.length ? row.tastes : [missing]) &&
      matches(query.galaxyFlavors, filterValues(row.galaxyFlavor, missing)) &&
      matches(query.cookwares, [row.cookware || missing]) &&
      matches(query.effects, effects.length > 0 ? effects : [missing]) &&
      matches(
        query.series,
        memberships.get(row.id)?.map((group) => String(group.id)) ??
          (membershipDataComplete ? [ungrouped] : []),
      )
    );
  });
  const ingredientSelection = normalizeIngredientSelection(data.ingredients.tagSource, {
    ingredientCategories: query.ingredientCategories,
    ingredientColors: query.ingredientColors,
    ingredientQualities: query.ingredientQualities,
  });
  const ingredientTagCounts =
    view === "items"
      ? dishIngredientTagCounts(
          data.ingredients.tagSource,
          data.ingredients.ingredientCandidatesByDishId,
          baseFiltered as DishItem[],
        )
      : new Map();
  const matchesIngredientTags = ingredientTagMatcher(
    data.ingredients.tagSource,
    ingredientSelection,
  );
  const filtered =
    view === "items" && ingredientSelectedIds(ingredientSelection).length > 0
      ? (baseFiltered as DishItem[]).filter((row) =>
          (data.ingredients.ingredientCandidatesByDishId.get(row.id) ?? []).some((itemId) =>
            matchesIngredientTags(itemId),
          ),
        )
      : baseFiltered;

  if (query.sort !== "original")
    filtered.sort((a, b) => {
      const direction = query.sort.endsWith("desc") ? -1 : 1;
      if (query.sort.startsWith("members"))
        return compareListCount(
          "dishIds" in a ? a.dishIds?.length : null,
          "dishIds" in b ? b.dishIds?.length : null,
          direction,
        );
      if (query.sort.startsWith("name")) return direction * a.name.localeCompare(b.name, "zh-CN");
      if (a.quality === null) return b.quality === null ? 0 : 1;
      if (b.quality === null) return -1;
      return direction * (a.quality - b.quality);
    });

  return { rows: filtered, total: filtered.length, memberships, ingredientTagCounts };
}
import { compareListCount } from "../sort";
