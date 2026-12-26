import {
  ListChoiceMenuGroup,
  ListChoiceSelect,
  ListChoiceToggle,
} from "@/features/wiki-pages/list-page/choice-filter";
import { ListFilterButton } from "@/features/wiki-pages/list-page/filter-button";
import { m } from "@/paraglide/messages.js";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/ui/components/dropdown-menu";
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
  resources = [],
  resourceCounts,
  onChange,
}: {
  search: StarseaSearch;
  regions?: StarseaRegionSummary[];
  counts?: ReadonlyMap<string, number>;
  scopes?: ReadonlyMap<string, number>;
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
      <div className="flex min-w-0 items-center gap-2 @max-4xl/toolbar:hidden">
        <ListChoiceSelect {...region} disabled={!onChange} />
        <ListChoiceSelect {...resource} disabled={!onChange} />
        <div className="contents @5xl/toolbar:hidden">
          <ListChoiceSelect {...scope} disabled={!onChange} />
        </div>
        <ListChoiceToggle {...scope} inToolbar disabled={!onChange} />
      </div>
      <DropdownMenu>
        <DropdownMenuTrigger
          disabled={!onChange}
          render={
            <ListFilterButton
              className="@4xl/toolbar:hidden"
              count={
                [search.region, search.scope, search.resource, search.time].filter(Boolean).length
              }
            />
          }
        />
        <DropdownMenuContent>
          <ListChoiceMenuGroup {...region} />
          <DropdownMenuSeparator />
          <ListChoiceMenuGroup {...resource} />
          <DropdownMenuSeparator />
          <ListChoiceMenuGroup {...scope} />
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  );
}
