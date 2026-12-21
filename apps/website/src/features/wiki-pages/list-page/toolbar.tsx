import { m } from "@/paraglide/messages.js";
import type { ReactNode } from "react";
import { SearchInput } from "@/ui/components/search-input";
import { ListFilterButton } from "./filter-button";
import { FilterSummary, type FilterSummaryProps } from "./filter-summary";
import { ListLayoutToggle } from "./layout-toggle";
import { SortControl, type SortControlProps } from "./sort-control";
import type { ListLayout } from "./layout";

export function ListToolbar({
  title,
  searchLabel,
  query,
  summary,
  onQueryChange,
  sort,
  layout,
  onLayoutChange,
  layoutToggle,
  filters,
}: ListToolbarProps & { summary: FilterSummaryProps }) {
  const loading = summary.total === null;
  return (
    <div data-list-toolbar="" className="@container/toolbar flex shrink-0 flex-col gap-1">
      <div className="flex flex-wrap items-center gap-2 @2xl/toolbar:flex-nowrap">
        <SearchInput
          className="flex-1 @max-xs/toolbar:flex-none @2xl/toolbar:w-1/3 @2xl/toolbar:max-w-sm @2xl/toolbar:flex-none"
          ariaLabel={searchLabel}
          placeholder={m.list_search_placeholder()}
          value={query}
          onValueChange={onQueryChange}
          disabled={loading}
        />
        {filters ?? (loading && <ListFilterButton count={summary.selectedCount} disabled />)}
        {(sort || layout || layoutToggle) && (
          <div className="ms-auto flex min-w-0 items-center gap-2">
            {sort && (
              <SortControl {...sort} disabled={loading} label={m.list_sort_aria({ title })} />
            )}
            {layoutToggle ??
              (layout && (
                <ListLayoutToggle
                  title={title}
                  layout={layout}
                  onLayoutChange={onLayoutChange}
                  disabled={loading}
                />
              ))}
          </div>
        )}
      </div>
      <FilterSummary {...summary} />
    </div>
  );
}

export interface ListToolbarProps {
  title: string;
  searchLabel: string;
  query: string;
  onQueryChange?: (value: string, replace: boolean) => void;
  sort?: SortControlProps;
  layout?: ListLayout;
  onLayoutChange?: (value: ListLayout) => void;
  layoutToggle?: ReactNode;
  filters?: ReactNode;
}
