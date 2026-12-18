import { layouts, type ListLayout } from "@/features/wiki-pages/list-page/layout";
import { ListLoading } from "@/features/wiki-pages/list-page/loading";
import type { ListSort } from "@/features/wiki-pages/list-page/sort";
import type { ListColumnMetadata } from "@/features/wiki-pages/list-page/table-columns";
import { useLayoutValue } from "@/features/wiki-pages/list-page/use-list-layout";
import type { ListPresentation } from "./list";

export function OmnidexListLoading<View extends string>({
  presentation,
  search,
  columns,
  selectedFilters,
}: {
  presentation: ListPresentation<View>;
  search: { view: View; q: string; sort: ListSort; layout?: ListLayout };
  columns: readonly ListColumnMetadata[];
  selectedFilters: readonly string[];
}) {
  const layout = useLayoutValue(layouts.omnidex, search.layout);
  const { title, tabs, grid, card, searchLabel, placeholder, options } = presentation;
  return (
    <ListLoading
      tabs={tabs}
      view={search.view}
      grid={grid}
      card={card}
      columns={columns}
      selectedFilters={selectedFilters}
      toolbar={{
        title,
        layout,
        searchLabel,
        placeholder,
        query: search.q,
        sort: { value: search.sort, options },
      }}
    />
  );
}
