import { m } from "@/paraglide/messages.js";
import { getLocale } from "@/paraglide/runtime.js";
import { choiceOptions, filterValues, withOptionIcons } from "../filter-types";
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
import { facetOptions } from "../data/tag-facets";
import { unlockOption, effectValues, tasteName } from "./presentation";
import { missing, ungrouped } from "./search";
import type { FilterKey, DishView as View, ViewQuery } from "./search";

export type FilterGroup = ListFilterGroup<FilterKey>;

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
    .map((label, value) => ({ value: String(value), label: label() }))
    .concat(missingQuality ? [{ value: missing, label: m.missing() }] : []);
  if (view === "series") return [{ key: "qualities", label: m.quality(), options: qualities }];

  return [
    {
      key: "difficulties",
      label: m.difficulty(),
      options: withOptionIcons(
        choiceOptions(
          data.items.map((row) => (row.difficulty ? [row.difficulty] : null)),
          missing,
        ),
        data.difficultyIcons,
      ),
    },
    {
      key: "difficultyRequirements",
      label: m.unlock_conditions(),
      options: facetOptions(data.items.flatMap((row) => unlockOption(row) ?? [])),
      fullWidth: true,
    },
    {
      key: "tastes",
      label: m.label_taste(),
      options: choiceOptions(
        data.items.map(
          (row) => row.tastes?.map((value) => ({ value, label: tasteName(value) })) ?? null,
        ),
        missing,
      ),
    },
    {
      key: "galaxyFlavors",
      label: m.label_galactic_flavor(),
      options: choiceOptions(
        data.items.map((row) => row.galaxyFlavor),
        missing,
      ),
      fullWidth: true,
    },
    {
      key: "cookwares",
      label: m.cookware(),
      options: withOptionIcons(
        choiceOptions(
          data.items.map((row) => (row.cookware ? [row.cookware] : null)),
          missing,
        ),
        data.cookwareIcons,
      ),
    },
    {
      key: "effects",
      label: m.label_effect(),
      options: withOptionIcons(
        choiceOptions(data.items.map(effectValues), missing),
        data.effectIcons,
      ),
      fullWidth: true,
    },
    { key: "qualities", label: m.quality(), options: qualities },
    {
      key: "series",
      label: m.belongs_to_series(),
      options: data.series
        .filter((group) => group.dishIds !== null)
        .map((group) => ({ value: String(group.id), label: group.name }))
        .concat(
          data.series.every((group) => group.dishIds !== null)
            ? [{ value: ungrouped, label: m.label_ungrouped_series() }]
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
      matches(query.difficulties, [row.difficulty?.value ?? missing]) &&
      matches(query.difficultyRequirements, row.unlock ? [row.unlock.value] : []) &&
      matches(query.tastes, row.tastes?.length ? row.tastes : [missing]) &&
      matches(query.galaxyFlavors, filterValues(row.galaxyFlavor, missing)) &&
      matches(query.cookwares, [row.cookware?.value ?? missing]) &&
      matches(query.effects, filterValues(row.effects, missing)) &&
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
