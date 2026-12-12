import { m } from "@/paraglide/messages.js";
import { stockCategoryLabel } from "./stock-category";
import { facetOptions, matchesFacet } from "@/features/omnidex/data/tag-facets";
import { getLocale } from "@/paraglide/runtime.js";
import { choiceOptions, filterValues, withOptionIcons } from "@/features/omnidex/filter-types";
import { indexMembership } from "@/features/omnidex/data/membership";
import type { PlantsTab } from "./data";
import { plantSeedHarvestCount, seedSeries, type PlantsData } from "./model";
import { missing, ungrouped } from "./search";
import type { FilterKey, Sort, View, ViewQuery } from "./search";
import type { FilterGroup as ListFilterGroup } from "@/features/omnidex/filter-panel";
import { rarityNames } from "@/features/omnidex/rarity";
import { createNameMatcher } from "@/features/name-search/matcher";

export type Option = { value: string; label: string };
export type FilterGroup = ListFilterGroup<FilterKey>;

function options(values: (string | null)[]): Option[] {
  return [...new Set(values.map((value) => (value ? value : missing)))]
    .sort((a, b) => (a === missing ? 1 : b === missing ? -1 : a.localeCompare(b, getLocale())))
    .map((value) => ({ value, label: value === missing ? m.missing() : value }));
}

export function filterGroups(
  data: Pick<PlantsData, "stocks" | "seeds" | "items" | "series" | "groupIcons">,
  view: View = "items",
): FilterGroup[] {
  if (view === "stocks")
    return [
      {
        key: "categories",
        label: m.category(),
        options: facetOptions(
          data.stocks.map(({ stockCategory }) => ({
            value: stockCategory,
            label: stockCategoryLabel(stockCategory),
          })),
        ),
      },
    ];
  if (view === "seeds") {
    const usedSeriesIds = new Set(
      data.seeds.flatMap((seed) => seedSeries(seed.plantIds, data.series).map((group) => group.id)),
    );
    const complete = data.series.every((group) => group.plantIds !== null);
    return [
      {
        key: "harvestCounts",
        label: m.label_harvest_count(),
        options: options(
          data.seeds
            .map(plantSeedHarvestCount)
            .map((count) => (count === null ? null : String(count))),
        ),
      },
      {
        key: "series",
        label: m.belongs_to_series(),
        options: data.series
          .filter((group) => usedSeriesIds.has(group.id))
          .map((group) => ({ value: String(group.id), label: group.name }))
          .concat(complete ? [{ value: ungrouped, label: m.label_ungrouped_series() }] : []),
        fullWidth: true,
      },
    ];
  }
  const groups: FilterGroup[] = [
    {
      key: "groups",
      label: m.omnidex_group(),
      options: withOptionIcons(
        facetOptions(data.items.flatMap((row) => (row.group ? [row.group] : []))).sort(
          (left, right) => Number(left.value) - Number(right.value),
        ),
        data.groupIcons,
      ),
    },
    {
      key: "flowerColors",
      label: m.label_flower_color(),
      options: choiceOptions(
        data.items.map((row) => row.flowerColors),
        missing,
      ),
    },
    {
      key: "categories",
      label: m.category(),
      options: facetOptions(data.items.flatMap((row) => row.classificationTags)),
    },
    {
      key: "rarities",
      label: m.rarity(),
      options: rarityNames
        .map((label, value) => ({ value: String(value), label: label() }))
        .concat(
          [...data.items, ...data.series].some((row) => row.rarity === null)
            ? [{ value: missing, label: m.missing() }]
            : [],
        ),
    },
    {
      key: "galaxies",
      label: m.label_growing_region(),
      options: choiceOptions(
        data.items.map((row) => row.originGalaxy),
        missing,
      ),
      fullWidth: true,
    },
    {
      key: "series",
      label: m.belongs_to_series(),
      options: data.series
        .filter((group) => group.plantIds !== null)
        .map((group) => ({ value: String(group.id), label: group.name }))
        .concat(
          data.series.every((group) => group.plantIds !== null)
            ? [{ value: ungrouped, label: m.label_ungrouped_series() }]
            : [],
        ),
      fullWidth: true,
    },
    {
      key: "harvestCounts",
      label: m.label_harvest_count(),
      options: options(
        data.items.map((row) => (row.harvestCount === null ? null : String(row.harvestCount))),
      ),
    },
  ];
  return view === "items"
    ? groups
    : groups.filter((group) => ["rarities", "flowerColors"].includes(group.key));
}

function matches(selected: string[], values: string[]): boolean {
  return selected.length === 0 || selected.some((value) => values.includes(value));
}

function sortRecords<T extends { name: string; rarity: number | null }>(rows: T[], sort: Sort) {
  if (sort === "original") return rows;
  const direction = sort.endsWith("desc") ? -1 : 1;
  return rows.sort((left, right) => {
    if (sort.startsWith("name"))
      return direction * left.name.localeCompare(right.name, getLocale());
    if (left.rarity === null) return right.rarity === null ? 0 : 1;
    if (right.rarity === null) return -1;
    return direction * (left.rarity - right.rarity);
  });
}

export function queryPlants(data: PlantsTab, query: ViewQuery) {
  const matchesName = createNameMatcher(query.q);
  if (data.view === "stocks") {
    const rows = data.rows.filter(
      (stock) => matchesName(stock.name) && matches(query.categories, [stock.stockCategory]),
    );
    return { rows: sortRecords(rows, query.sort), total: rows.length };
  }
  if (data.view === "seeds") {
    const seriesComplete = data.series.every((group) => group.plantIds !== null);
    const filtered = data.rows.filter((seed) => {
      return (
        matchesName(seed.name) &&
        matches(query.harvestCounts, [
          seed.harvestCount === null ? missing : String(seed.harvestCount),
        ]) &&
        belongsTo(query.series, seedSeries(seed.productIds, data.series), seriesComplete)
      );
    });
    return { rows: sortRecords(filtered, query.sort), total: filtered.length };
  }
  const matchesRow = (row: (typeof data.rows)[number]) =>
    matchesName(row.name) &&
    matches(query.rarities, [row.rarity === null ? missing : String(row.rarity)]) &&
    matches(query.flowerColors, filterValues(row.flowerColors, missing));
  if (data.view === "series") {
    const rows = data.rows.filter(matchesRow);
    return { rows: sortRecords(rows, query.sort), total: rows.length };
  }
  const memberships = indexMembership(data.series, (group) => group.plantIds);
  const membershipDataComplete = data.series.every((group) => group.plantIds !== null);
  const categoryOptions = facetOptions(data.rows.flatMap((row) => row.classificationTags));
  const filtered = data.rows.filter(
    (row) =>
      matchesRow(row) &&
      matches(query.groups, row.group ? [row.group.value] : []) &&
      matchesFacet(query.categories, categoryOptions, row.classificationTags) &&
      matches(query.galaxies, filterValues(row.originGalaxy, missing)) &&
      belongsTo(query.series, memberships.get(row.id) ?? [], membershipDataComplete) &&
      matches(query.harvestCounts, [
        row.harvestCount === null ? missing : String(row.harvestCount),
      ]),
  );
  return { rows: sortRecords(filtered, query.sort), total: filtered.length };
}

function belongsTo(selected: string[], groups: readonly { id: number }[], complete: boolean) {
  return matches(
    selected,
    groups.length ? groups.map((group) => String(group.id)) : complete ? [ungrouped] : [],
  );
}
