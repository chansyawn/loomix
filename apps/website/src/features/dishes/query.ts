import { sortRecords } from "@/features/wiki-pages/list-page/sort";
import { m } from "@/paraglide/messages.js";
import { createFilterCounter } from "@/features/omnidex/filters/filter-counts";
import {
  choiceOptions,
  filterValues,
  resolveFilterQuery,
} from "@/features/omnidex/filters/filter-types";
import { createNameMatcher } from "@/features/name-search/matcher";
import { indexMembership } from "@/features/omnidex/data/membership";
import type { FilterGroup as ListFilterGroup } from "@/features/omnidex/filters/filter-panel";
import { rarityNames } from "@/features/omnidex/display/rarity";
import {
  dishIngredientTagCounts,
  ingredientFilterGroups as buildIngredientFilterGroups,
  ingredientSelectedIds,
  ingredientTagMatcher,
  normalizeIngredientSelection,
} from "./ingredients/tag-filter";
import type { DishesBrowserData, DishesTab } from "./data";
import { restoreIngredientTags } from "./ingredients/model";
import { facetOptions } from "@/features/omnidex/data/tag-facets";
import { unlockOption, effectValues, tasteName } from "./presentation";
import { filterKeys, missing, ungrouped } from "./search";
import type { FilterKey, DishView as View, ViewQuery } from "./search";

export type FilterGroup = ListFilterGroup<FilterKey>;

export function dishFacets(
  data: Pick<DishesBrowserData, "items" | "series">,
  view: View,
): DishesTab<"items">["facets"] {
  const rows = view === "items" ? data.items : data.series;
  const missingRarity = rows.some((row) => row.rarity === null);
  const rarities = rarityNames
    .map((label, value) => ({ value: String(value), label: label() }))
    .concat(missingRarity ? [{ value: missing, label: m.missing() }] : []);
  if (view === "series") return [{ key: "rarities", label: m.rarity(), options: rarities }];

  return [
    {
      key: "difficulties",
      label: m.difficulty(),
      options: choiceOptions(
        data.items.map((row) => (row.difficulty ? [row.difficulty] : null)),
        missing,
      ).sort(
        (left, right) =>
          (left.value === missing ? Infinity : Number(left.value)) -
          (right.value === missing ? Infinity : Number(right.value)),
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
      options: choiceOptions(
        data.items.map((row) => (row.cookware ? [row.cookware] : null)),
        missing,
      ),
    },
    {
      key: "effects",
      label: m.special_effects(),
      options: choiceOptions(data.items.map(effectValues), missing),
      fullWidth: true,
    },
    { key: "rarities", label: m.rarity(), options: rarities },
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

export function queryDishes(data: DishesTab<View>, search: ViewQuery) {
  const query = resolveFilterQuery(data.facets, search);
  const matchesName = createNameMatcher(query.q);
  const counter = createFilterCounter<FilterKey>(query);
  const rarities = (row: (typeof data.rows)[number]) => [
    row.rarity === null ? missing : String(row.rarity),
  ];
  if (data.view === "series") {
    const rows = data.rows.filter(
      (row) => matchesName(row) && counter.matches({ rarities: rarities(row) }),
    );
    return {
      rows: sortRecords(rows, query.sort, { members: (row) => row.memberCount }),
      total: rows.length,
      groups: counter.groups(data.facets, filterKeys),
      query,
    };
  }
  const memberships = indexMembership(data.series, (group) => group.dishIds);
  const membershipDataComplete = data.series.every((group) => group.dishIds !== null);
  const tagSource = restoreIngredientTags(data.ingredientTags);
  const candidatesById = new Map(data.ingredientCandidates);
  const selection = normalizeIngredientSelection(tagSource, query);
  const matchesIngredientTags = ingredientTagMatcher(tagSource, selection);
  const hasSelection = ingredientSelectedIds(selection).length > 0;
  const baseFiltered: { id: number }[] = [];
  const rows = data.rows.filter((row) => {
    if (!matchesName(row)) return false;
    if (query.minStrength !== null && (row.strength === null || row.strength < query.minStrength))
      return false;
    if (query.maxStrength !== null && (row.strength === null || row.strength > query.maxStrength))
      return false;
    const ingredientMatch =
      !hasSelection || (candidatesById.get(row.id) ?? []).some(matchesIngredientTags);
    const baseMatch = counter.matches(
      {
        rarities: rarities(row),
        difficulties: [row.difficulty?.value ?? missing],
        difficultyRequirements: row.unlock ? [row.unlock.value] : [],
        tastes: row.tastes?.length ? row.tastes : [missing],
        galaxyFlavors: filterValues(row.galaxyFlavor, missing),
        cookwares: [row.cookware?.value ?? missing],
        effects: filterValues(row.effects, missing),
        series:
          memberships.get(row.id)?.map((group) => String(group.id)) ??
          (membershipDataComplete ? [ungrouped] : []),
      },
      ingredientMatch,
    );
    if (baseMatch) baseFiltered.push(row);
    return baseMatch && ingredientMatch;
  });
  const ingredientTagCounts = dishIngredientTagCounts(
    tagSource,
    candidatesById,
    baseFiltered,
    selection,
  );
  const groups: FilterGroup[] = [
    ...buildIngredientFilterGroups(tagSource, ingredientTagCounts),
    ...counter.groups(data.facets, undefined, ["difficulties"]),
  ];
  return {
    rows: sortRecords(rows, query.sort, {
      difficulty: (row) => (row.difficulty ? Number(row.difficulty.value) : null),
      strength: (row) => row.strength,
    }),
    total: rows.length,
    groups: groups.sort(
      (left, right) => filterKeys.indexOf(left.key) - filterKeys.indexOf(right.key),
    ),
    query: { ...query, ...selection },
  };
}
