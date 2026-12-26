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
  wideAt,
  children,
}: {
  group?: FilterGroup<"themeSeasons">;
  selected: string[];
  onChange?: (values: string[]) => void;
  totalSelected: number;
  wideAt: "3xl" | "5xl";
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
  return (
    <>
      {seasons && (
        <DropdownMenu>
          <DropdownMenuTrigger
            disabled={!onChange}
            render={
              <ListFilterButton
                className={wideAt === "3xl" ? "@max-3xl/toolbar:hidden" : "@max-5xl/toolbar:hidden"}
                label={group.label}
                count={selected.length}
              />
            }
          />
          <DropdownMenuContent>{seasons}</DropdownMenuContent>
        </DropdownMenu>
      )}
      <DropdownMenu>
        <DropdownMenuTrigger
          disabled={!onChange}
          render={
            <ListFilterButton
              className={wideAt === "3xl" ? "@3xl/toolbar:hidden" : "@5xl/toolbar:hidden"}
              count={totalSelected}
            />
          }
        />
        <DropdownMenuContent>
          {children}
          {seasons && <DropdownMenuSeparator />}
          {seasons}
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  );
}
