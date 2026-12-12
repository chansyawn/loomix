import { m } from "@/paraglide/messages.js";
import { facetOptions, matchesFacet } from "@/features/omnidex/data/tag-facets";
import { getLocale } from "@/paraglide/runtime.js";
import { choiceOptions, filterValues, withOptionIcons } from "@/features/omnidex/filter-types";
import { createNameMatcher } from "@/features/name-search/matcher";
import type { CreatureItem, CreatureSeries } from "./model.ts";
import { indexMembership } from "@/features/omnidex/data/membership";
import type { FilterGroup } from "@/features/omnidex/filter-panel";
import { rarityNames } from "@/features/omnidex/rarity";
import type { CreaturesData } from "./data";
import { missing, ungrouped } from "./search";
import type { FilterKey, View, ViewQuery } from "./search";

export function filterGroups(data: CreaturesData): FilterGroup<FilterKey>[] {
  return [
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
      key: "regions",
      label: m.label_region(),
      options: choiceOptions(
        data.items.map((row) => row.region),
        missing,
      ),
      fullWidth: true,
    },
    {
      key: "habitats",
      label: m.label_habitat(),
      options: choiceOptions(
        data.items.map((row) => row.habitat),
        missing,
      ),
    },
    {
      key: "seasons",
      label: m.label_active_season(),
      options: choiceOptions(
        data.items.map((row) => row.activeSeasons),
        missing,
      ),
    },
    {
      key: "times",
      label: m.label_active_time(),
      options: withOptionIcons(
        choiceOptions(
          data.items.map((row) => row.activeTimes),
          missing,
        ),
        data.habitIcons,
      ),
    },
    {
      key: "weather",
      label: m.label_active_weather(),
      options: withOptionIcons(
        choiceOptions(
          data.items.map((row) => row.activeWeather),
          missing,
        ),
        data.habitIcons,
      ),
    },
    {
      key: "series",
      label: m.belongs_to_series(),
      options: data.series
        .map((group) => ({ value: String(group.id), label: group.name }))
        .concat([{ value: ungrouped, label: m.label_ungrouped_series() }]),
      fullWidth: true,
    },
  ];
}
function matches(selected: string[], values: string[]): boolean {
  return selected.length === 0 || selected.some((value) => values.includes(value));
}
function matchesCondition(
  selected: string[],
  raw: CreatureItem["activeTimes"],
  universal: string,
): boolean {
  const values = filterValues(raw, missing);
  return (
    selected.length === 0 ||
    selected.some(
      (value) => values.includes(value) || (value !== missing && values.includes(universal)),
    )
  );
}
export function queryCreatures(data: CreaturesData, view: View, query: ViewQuery) {
  const memberships = indexMembership(data.series, (group) => group.creatureIds);
  const matchesName = createNameMatcher(query.q);
  const rows: (CreatureItem | CreatureSeries)[] = view === "items" ? data.items : data.series;
  const categoryOptions = facetOptions(data.items.flatMap((row) => row.classificationTags));
  const filtered = rows.filter((row) => {
    if (
      !matchesName(row.name) ||
      !matches(query.rarities, [row.rarity === null ? missing : String(row.rarity)])
    )
      return false;
    if (!("classificationTags" in row)) return true;
    return (
      matchesFacet(query.categories, categoryOptions, row.classificationTags) &&
      matches(query.regions, filterValues(row.region, missing)) &&
      matches(query.habitats, filterValues(row.habitat, missing)) &&
      matches(
        query.series,
        memberships.get(row.id)?.map((group) => String(group.id)) ?? [ungrouped],
      ) &&
      matchesCondition(query.seasons, row.activeSeasons, "AllSeason") &&
      matchesCondition(query.times, row.activeTimes, "Codex_Time_All") &&
      matchesCondition(query.weather, row.activeWeather, "WeatherMode_All")
    );
  });
  if (query.sort !== "original")
    filtered.sort((a, b) => {
      const direction = query.sort.endsWith("desc") ? -1 : 1;
      if (query.sort.startsWith("name"))
        return direction * a.name.localeCompare(b.name, getLocale());
      if (a.rarity === null) return b.rarity === null ? 0 : 1;
      if (b.rarity === null) return -1;
      return direction * (a.rarity - b.rarity);
    });
  return { rows: filtered, total: filtered.length };
}
