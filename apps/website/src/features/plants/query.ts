import { m } from "@/paraglide/messages.js";
import { stockCategoryLabel } from "./stock-category";
import { facetOptions } from "@/features/omnidex/data/tag-facets";
import { acceptedValues, createFilterCounter } from "@/features/omnidex/filter-counts";
import { getLocale } from "@/paraglide/runtime.js";
import { choiceOptions, filterValues } from "@/features/omnidex/filter-types";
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
  data: Pick<PlantsData, "stocks" | "seeds" | "items" | "series">,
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
      options: facetOptions(data.items.flatMap((row) => (row.group ? [row.group] : []))).sort(
        (left, right) => Number(left.value) - Number(right.value),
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
  const counter = createFilterCounter<FilterKey>({
    ...query,
    categories:
      data.view === "items"
        ? acceptedValues(
            query.categories,
            data.facets.find((group) => group.key === "categories")?.options ?? [],
          )
        : query.categories,
  });
  if (data.view === "stocks") {
    const rows = data.rows.filter(
      (stock) => matchesName(stock.name) && counter.matches({ categories: [stock.stockCategory] }),
    );
    return {
      rows: sortRecords(rows, query.sort),
      total: rows.length,
      groups: counter.groups(data.facets),
    };
  }
  if (data.view === "seeds") {
    const seriesComplete = data.series.every((group) => group.plantIds !== null);
    const filtered = data.rows.filter((seed) => {
      return (
        matchesName(seed.name) &&
        counter.matches({
          harvestCounts: [seed.harvestCount === null ? missing : String(seed.harvestCount)],
          series: seriesValues(seedSeries(seed.productIds, data.series), seriesComplete),
        })
      );
    });
    return {
      rows: sortRecords(filtered, query.sort),
      total: filtered.length,
      groups: counter.groups(data.facets),
    };
  }
  const common = (row: (typeof data.rows)[number]) => ({
    rarities: [row.rarity === null ? missing : String(row.rarity)],
    flowerColors: filterValues(row.flowerColors, missing),
  });
  if (data.view === "series") {
    const rows = data.rows.filter((row) => matchesName(row.name) && counter.matches(common(row)));
    return {
      rows: sortRecords(rows, query.sort),
      total: rows.length,
      groups: counter.groups(data.facets),
    };
  }
  const memberships = indexMembership(data.series, (group) => group.plantIds);
  const membershipDataComplete = data.series.every((group) => group.plantIds !== null);
  const filtered = data.rows.filter(
    (row) =>
      matchesName(row.name) &&
      counter.matches({
        ...common(row),
        groups: row.group ? [row.group.value] : [],
        categories: row.classificationTags.map((tag) => tag.value),
        galaxies: filterValues(row.originGalaxy, missing),
        series: seriesValues(memberships.get(row.id) ?? [], membershipDataComplete),
        harvestCounts: [row.harvestCount === null ? missing : String(row.harvestCount)],
      }),
  );
  return {
    rows: sortRecords(filtered, query.sort),
    total: filtered.length,
    groups: counter.groups(data.facets),
  };
}

function seriesValues(groups: readonly { id: number }[], complete: boolean) {
  return groups.length ? groups.map((group) => String(group.id)) : complete ? [ungrouped] : [];
}
