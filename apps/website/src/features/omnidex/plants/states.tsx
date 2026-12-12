import { m } from "@/paraglide/messages.js";
import { useRouterState } from "@tanstack/react-router";
import { ListLoading } from "@/features/wiki-pages/list-page/loading";
import { ListLoadError } from "@/features/wiki-pages/list-page/states";
import { useListLayout } from "@/features/wiki-pages/list-page/use-list-layout";
import { filterKeys, plantsSearchSchema, seedSortOptions, sortOptions } from "./search";
import { plantsTableColumns } from "./table-columns";
import { title, tabs, listPresentation } from "./list-presentation";

export function PlantsLoading() {
  const raw = useRouterState({ select: (state) => state.location.search });
  const search = plantsSearchSchema.parse(raw);
  const query = search[search.view];
  const { layout } = useListLayout(search.layout);
  const presentation = listPresentation(search.view);
  return (
    <ListLoading
      selectedFilters={filterKeys.flatMap((key) => query[key])}
      tabs={tabs()}
      view={search.view}
      {...presentation}
      columns={plantsTableColumns(search.view)}
      toolbar={{
        title: title(),
        layout,
        searchLabel: presentation.searchLabel,
        placeholder: presentation.placeholder,
        query: query.q,
        sort: {
          value: query.sort,
          options: search.view === "seeds" ? seedSortOptions() : sortOptions(),
        },
      }}
    />
  );
}

export function PlantsLoadError({ onRetry }: { onRetry: () => void }) {
  return <ListLoadError title={m.list_load_error({ title: title() })} onRetry={onRetry} />;
}
