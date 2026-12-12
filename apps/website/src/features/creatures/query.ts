import { m } from "@/paraglide/messages.js";
import { facetOptions } from "@/features/omnidex/data/tag-facets";
import { acceptedValues, createFilterCounter } from "@/features/omnidex/filter-counts";
import { getLocale } from "@/paraglide/runtime.js";
import { choiceOptions, filterValues } from "@/features/omnidex/filter-types";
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
      options: choiceOptions(
        data.items.map((row) => row.activeTimes),
        missing,
      ),
    },
    {
      key: "weather",
      label: m.label_active_weather(),
      options: choiceOptions(
        data.items.map((row) => row.activeWeather),
        missing,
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
export function queryCreatures(data: CreaturesData, view: View, query: ViewQuery) {
  const memberships = indexMembership(data.series, (group) => group.creatureIds);
  const matchesName = createNameMatcher(query.q);
  const rows: (CreatureItem | CreatureSeries)[] = view === "items" ? data.items : data.series;
  const groups = filterGroups(data).filter((group) => view === "items" || group.key === "rarities");
  const options = (key: FilterKey) => groups.find((group) => group.key === key)?.options ?? [];
  const counter = createFilterCounter<FilterKey>({
    ...query,
    categories: acceptedValues(query.categories, options("categories")),
  });
  function condition(key: "seasons" | "times" | "weather", universal: string) {
    const all = [...options(key).map((option) => option.value), ...query[key]].filter(
      (value) => value !== missing,
    );
    return (raw: CreatureItem["activeTimes"]) => {
      const values = filterValues(raw, missing);
      return values.includes(universal) ? all : values;
    };
  }
  const seasons = condition("seasons", "AllSeason");
  const times = condition("times", "Codex_Time_All");
  const weather = condition("weather", "WeatherMode_All");
  const filtered = rows.filter((row) => {
    if (!matchesName(row.name)) return false;
    const rarities = [row.rarity === null ? missing : String(row.rarity)];
    if (!("classificationTags" in row)) return counter.matches({ rarities });
    return counter.matches({
      rarities,
      categories: row.classificationTags.map((tag) => tag.value),
      regions: filterValues(row.region, missing),
      habitats: filterValues(row.habitat, missing),
      series: memberships.get(row.id)?.map((group) => String(group.id)) ?? [ungrouped],
      seasons: seasons(row.activeSeasons),
      times: times(row.activeTimes),
      weather: weather(row.activeWeather),
    });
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
  return { rows: filtered, total: filtered.length, groups: counter.groups(groups) };
}
