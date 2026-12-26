import {
  ListChoiceMenuGroup,
  ListChoiceSelect,
  ListChoiceToggle,
} from "@/features/wiki-pages/list-page/choice-filter";
import type { FilterGroup } from "@/features/omnidex/filters/filter-types";
import { SeasonFilterMenu } from "@/features/seasons/filter-menu";
import { m } from "@/paraglide/messages.js";
import { DropdownMenuSeparator } from "@/ui/components/dropdown-menu";
import type { StarseaSearch } from "./search";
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
  onChange,
}: {
  search: StarseaSearch;
  regions?: StarseaRegionSummary[];
  counts?: ReadonlyMap<string, number>;
  scopes?: ReadonlyMap<string, number>;
  seasons?: FilterGroup<"themeSeasons">;
  resources?: { id: number; name: string }[];
  resourceCounts?: ReadonlyMap<string, number>;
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
        <ListChoiceToggle {...scope} inToolbar disabled={!onChange} />
      </div>
      <SeasonFilterMenu
        wideAt="5xl"
        group={seasons}
        selected={search.themeSeasons}
        totalSelected={
          [search.region, search.scope, search.resource].filter(Boolean).length +
          search.themeSeasons.length
        }
        onChange={onChange && ((themeSeasons) => onChange({ themeSeasons }))}
      >
        <ListChoiceMenuGroup {...region} />
        <DropdownMenuSeparator />
        <ListChoiceMenuGroup {...resource} />
        <DropdownMenuSeparator />
        <ListChoiceMenuGroup {...scope} />
      </SeasonFilterMenu>
    </>
  );
}
