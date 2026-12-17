import { m } from "@/paraglide/messages.js";
import type { ReactNode } from "react";
import { SearchInput } from "@/ui/components/search-input";
import { SortControl, type SortControlProps } from "./sort-control";
import type { ListLayout } from "./layout";
import { ToolbarLayout } from "./toolbar-layout";

export function ListToolbar({
  title,
  searchLabel,
  placeholder,
  query,
  onQueryChange,
  sort,
  layout,
  onLayoutChange,
  layoutToggle,
  filters,
  disabled = false,
}: ListToolbarProps) {
  return (
    <ToolbarLayout
      title={title}
      layout={layout}
      onLayoutChange={onLayoutChange}
      layoutToggle={layoutToggle}
      disabled={disabled}
      filters={filters}
      search={
        <SearchInput
          ariaLabel={searchLabel}
          placeholder={placeholder}
          value={query}
          onValueChange={onQueryChange}
          disabled={disabled}
        />
      }
      sort={
        sort && <SortControl {...sort} disabled={disabled} label={m.list_sort_aria({ title })} />
      }
    />
  );
}

export interface ListToolbarProps {
  title: string;
  searchLabel: string;
  placeholder: string;
  query: string;
  onQueryChange?: (value: string, replace: boolean) => void;
  sort?: SortControlProps;
  layout?: ListLayout;
  onLayoutChange?: (value: ListLayout) => void;
  layoutToggle?: ReactNode;
  filters?: ReactNode;
  disabled?: boolean;
}
