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
    { value: "exploration", label: m.islet_exploration() },
    { value: "encounter", label: m.islet_encounter() },
  ] as const;

export function StarseaFilters({
  search,
  regions = [],
  counts,
  scopes,
  seasons,
  onChange,
}: {
  search: StarseaSearch;
  regions?: StarseaRegionSummary[];
  counts?: ReadonlyMap<string, number>;
  scopes?: ReadonlyMap<string, number>;
  seasons?: FilterGroup<"themeSeasons">;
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
      <div className="flex min-w-0 items-center gap-2 @max-3xl/toolbar:hidden">
        <ListChoiceSelect {...region} disabled={!onChange} />
        <div className="contents @5xl/toolbar:hidden">
          <ListChoiceSelect {...scope} disabled={!onChange} />
        </div>
        <ListChoiceToggle {...scope} inToolbar disabled={!onChange} />
      </div>
      <SeasonFilterMenu
        wideAt="3xl"
        group={seasons}
        selected={search.themeSeasons}
        totalSelected={
          Number(!!search.region) + Number(!!search.scope) + search.themeSeasons.length
        }
        onChange={onChange && ((themeSeasons) => onChange({ themeSeasons }))}
      >
        <ListChoiceMenuGroup {...region} />
        <DropdownMenuSeparator />
        <ListChoiceMenuGroup {...scope} />
      </SeasonFilterMenu>
    </>
  );
}
