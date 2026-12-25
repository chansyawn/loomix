import { seasonFilter, seasonValues } from "@/features/seasons/filter";
import { sortRecords } from "@/features/wiki-pages/list-page/sort";
import { m } from "@/paraglide/messages.js";
import { facetOptions } from "@/features/omnidex/data/tag-facets";
import { createFilterCounter } from "@/features/omnidex/filters/filter-counts";
import {
  choiceOptions,
  filterValues,
  resolveFilterQuery,
} from "@/features/omnidex/filters/filter-types";
import { createNameMatcher } from "@/features/name-search/matcher";
import type { CreatureItem, CreatureSeries } from "./model.ts";
import { indexMembership } from "@/features/omnidex/data/membership";
import type { FilterGroup } from "@/features/omnidex/filters/filter-panel";
import { rarityNames } from "@/features/omnidex/display/rarity";
import type { CreaturesData } from "./data";
import { filterKeys, missing, ungrouped } from "./search";
import type { FilterKey, View, ViewQuery } from "./search";

const seasonsInOrder = ["Spring", "Summer", "Autumn", "Winter", "AllSeason", missing];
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
      ).sort(
        (left, right) => seasonsInOrder.indexOf(left.value) - seasonsInOrder.indexOf(right.value),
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
export function queryCreatures(data: CreaturesData, view: View, search: ViewQuery) {
  const memberships = indexMembership(data.series, (group) => group.creatureIds);
  const rows: (CreatureItem | CreatureSeries)[] = view === "items" ? data.items : data.series;
  const groups = filterGroups(data).filter((group) => view === "items" || group.key === "rarities");
  groups.push(seasonFilter(rows));
  const query = resolveFilterQuery(groups, search);
  const matchesName = createNameMatcher(query.q);
  const counter = createFilterCounter<FilterKey>(query);
  function condition(key: "seasons" | "times" | "weather", universal: string) {
    const options = groups.find((group) => group.key === key)?.options ?? [];
    const all = options.map((option) => option.value).filter((value) => value !== missing);
    return (raw: CreatureItem["activeTimes"]) => {
      const values = filterValues(raw, missing);
      return values.includes(universal) ? all : values;
    };
  }
  const seasons = condition("seasons", "AllSeason");
  const times = condition("times", "Codex_Time_All");
  const weather = condition("weather", "WeatherMode_All");
  const filtered = rows.filter((row) => {
    if (!matchesName(row)) return false;
    const rarities = [row.rarity === null ? missing : String(row.rarity)];
    if (!("classificationTags" in row))
      return counter.matches({ rarities, themeSeasons: seasonValues(row) });
    return counter.matches({
      rarities,
      themeSeasons: seasonValues(row),
      categories: row.classificationTags.map((tag) => tag.value),
      regions: filterValues(row.region, missing),
      habitats: filterValues(row.habitat, missing),
      series: memberships.get(row.id)?.map((group) => String(group.id)) ?? [ungrouped],
      seasons: seasons(row.activeSeasons),
      times: times(row.activeTimes),
      weather: weather(row.activeWeather),
    });
  });
  sortRecords(filtered, query.sort, {
    minSize: (row) => ("size" in row ? row.size?.min : null),
    maxSize: (row) => ("size" in row ? row.size?.max : null),
    members: (row) => ("creatureIds" in row ? row.creatureIds?.length : null),
  });
  return {
    query,
    rows: filtered,
    total: filtered.length,
    groups: counter.groups(groups, filterKeys, ["seasons"]),
  };
}
