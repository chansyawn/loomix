import {
  ListChoiceMenuGroup,
  ListChoiceSelect,
} from "@/features/wiki-pages/list-page/choice-filter";
import type { FilterGroup } from "@/features/omnidex/filters/filter-types";
import { SeasonFilterMenu } from "@/features/seasons/filter-menu";
import { m } from "@/paraglide/messages.js";
import { DropdownMenuSeparator } from "@/ui/components/dropdown-menu";
import { timeName } from "./islet-time";
import { isletTimes, starseaFilterCount, type StarseaSearch } from "./search";
import type { StarseaRegionSummary } from "./view";

export const isletScopes = () =>
  [
    { value: "exploration", label: m.starsea_exploration_scope() },
    { value: "encounter", label: m.islet_encounter() },
  ] as const;

export function StarseaFilters({
  search,
  regions = [],
  counts,
  scopes,
  seasons,
  resources = [],
  resourceCounts,
  timeCounts,
  onChange,
}: {
  search: StarseaSearch;
  regions?: StarseaRegionSummary[];
  counts?: ReadonlyMap<string, number>;
  scopes?: ReadonlyMap<string, number>;
  seasons?: FilterGroup<"themeSeasons">;
  resources?: { id: number; name: string }[];
  resourceCounts?: ReadonlyMap<string, number>;
  timeCounts?: ReadonlyMap<string, number>;
  onChange?: (patch: Partial<StarseaSearch>) => void;
}) {
  const region = {
    label: m.islet_region(),
    allLabel: m.all_starsea(),
    options: regions.map(({ id, name }) => ({ value: String(id), label: name })),
    value: String(search.region ?? ""),
    counts,
    onChange: (value: string) => onChange?.({ region: value ? Number(value) : null }),
  };
  const options = isletScopes();
  const resource = {
    label: m.starsea_resource_type(),
    options: resources.map(({ id, name }) => ({ value: String(id), label: name })),
    value: String(search.resource ?? ""),
    counts: resourceCounts,
    onChange: (value: string) => onChange?.({ resource: value ? Number(value) : null }),
  };
  const time = {
    label: m.starsea_time(),
    options: isletTimes.map((value) => ({ value, label: timeName(value) })),
    counts: timeCounts,
    value: search.time,
    onChange: (value: string) =>
      onChange?.({ time: isletTimes.find((time) => time === value) ?? "" }),
  };
  const scope = {
    label: m.search_islet(),
    options,
    value: search.scope,
    counts: scopes,
    onChange: (value: string) =>
      onChange?.({ scope: options.find((option) => option.value === value)?.value ?? "" }),
  };
  return (
    <>
      <div className="flex min-w-0 items-center gap-2 @max-5xl/toolbar:hidden">
        <ListChoiceSelect {...region} disabled={!onChange} />
        <ListChoiceSelect {...resource} disabled={!onChange} />
      </div>
      <SeasonFilterMenu
        group={seasons}
        selected={search.themeSeasons}
        totalSelected={starseaFilterCount(search)}
        additional={{
          selectedCount: [time.value, scope.value].filter(Boolean).length,
          content: (
            <>
              <ListChoiceMenuGroup {...time} />
              <DropdownMenuSeparator />
              <ListChoiceMenuGroup {...scope} />
            </>
          ),
        }}
        onChange={onChange && ((themeSeasons) => onChange({ themeSeasons }))}
      >
        <ListChoiceMenuGroup {...region} />
        <DropdownMenuSeparator />
        <ListChoiceMenuGroup {...resource} />
      </SeasonFilterMenu>
    </>
  );
}
