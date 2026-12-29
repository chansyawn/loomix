import type { ReactNode } from "react";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/ui/components/dropdown-menu";
import { ListFilterButton } from "@/features/wiki-pages/list-page/filter-button";
import { FilterCount } from "@/features/wiki-pages/list-page/filter-count";
import { toggleFilterSelection, type FilterGroup } from "@/features/omnidex/filters/filter-types";

export function SeasonFilterMenu({
  group,
  selected,
  onChange,
  totalSelected,
  additional,
  children,
}: {
  group?: FilterGroup<"themeSeasons">;
  selected: string[];
  onChange?: (values: string[]) => void;
  totalSelected: number;
  additional?: { content: ReactNode; selectedCount: number };
  children: ReactNode;
}) {
  const seasons = !!group?.options.length && (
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
              onChange?.(toggleFilterSelection(group, value, next, selected))
            }
          >
            {label}
            <FilterCount count={count} />
          </DropdownMenuCheckboxItem>
        );
      })}
    </DropdownMenuGroup>
  );
  const menu = (additional || seasons) && (
    <>
      {additional?.content}
      {additional && seasons && <DropdownMenuSeparator />}
      {seasons}
    </>
  );
  return (
    <>
      {menu && (
        <DropdownMenu>
          <DropdownMenuTrigger
            disabled={!onChange}
            render={
              <ListFilterButton
                className="@max-5xl/toolbar:hidden"
                label={additional ? undefined : group?.label}
                count={selected.length + (additional?.selectedCount ?? 0)}
              />
            }
          />
          <DropdownMenuContent>{menu}</DropdownMenuContent>
        </DropdownMenu>
      )}
      <DropdownMenu>
        <DropdownMenuTrigger
          disabled={!onChange}
          render={<ListFilterButton className="@5xl/toolbar:hidden" count={totalSelected} />}
        />
        <DropdownMenuContent>
          {children}
          {menu && <DropdownMenuSeparator />}
          {menu}
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  );
}
