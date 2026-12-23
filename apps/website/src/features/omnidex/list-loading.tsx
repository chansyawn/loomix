import { selectedFilterCount } from "./filters/filter-types";
import { useRouterState } from "@tanstack/react-router";
import type { ListLayout } from "@/features/wiki-pages/list-page/layout";
import { ListLoading } from "@/features/wiki-pages/list-page/loading";
import type { ListSort } from "@/features/wiki-pages/list-page/sort";
import type { ListColumnMetadata } from "@/features/wiki-pages/list-page/table-columns";
import type { ListPresentation } from "./list";

type ListSearch<View extends string, Key extends string> = {
  view: View;
  q: string;
  sort: ListSort;
  layout: ListLayout;
} & Record<Key, string[]>;

export function OmnidexListLoading<View extends string, Key extends string>({
  schema,
  presentation,
  columns,
  filterKeys,
}: {
  schema: { parse: (value: unknown) => ListSearch<View, Key> };
  presentation: (view: View) => ListPresentation<View>;
  columns: (view: View) => readonly ListColumnMetadata[];
  filterKeys: readonly Key[];
}) {
  const raw = useRouterState({ select: (state) => state.location.search });
  const search = schema.parse(raw);
  const { title, tabs, grid, card, searchLabel, options } = presentation(search.view);
  return (
    <ListLoading
      tabs={tabs}
      view={search.view}
      grid={grid}
      card={card}
      columns={columns(search.view)}
      selectedCount={selectedFilterCount(search, filterKeys)}
      toolbar={{
        title,
        layout: search.layout,
        searchLabel,
        query: search.q,
        sort: { value: search.sort, options },
      }}
    />
  );
}
