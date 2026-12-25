import {
  DropdownMenuCheckboxItem,
  DropdownMenuGroup,
  DropdownMenuLabel,
} from "@/ui/components/dropdown-menu";
import { FilterCount } from "@/features/wiki-pages/list-page/filter-count";
import { toggleFilterSelection, type FilterGroup } from "@/features/omnidex/filters/filter-types";

export function SeasonMenuGroup({
  group,
  selected,
  onChange,
}: {
  group: FilterGroup<"themeSeasons">;
  selected: string[];
  onChange: (values: string[]) => void;
}) {
  return (
    <DropdownMenuGroup>
      <DropdownMenuLabel>{group.label}</DropdownMenuLabel>
      {group.options.map(({ value, label, count }) => {
        const checked = selected.includes(value);
        return (
          <DropdownMenuCheckboxItem
            key={value}
            checked={checked}
            disabled={!checked && count === 0}
            closeOnClick={false}
            onCheckedChange={(next) =>
              onChange(toggleFilterSelection(group, value, next, selected))
            }
          >
            {label}
            <FilterCount count={count} />
          </DropdownMenuCheckboxItem>
        );
      })}
    </DropdownMenuGroup>
  );
}
