import { m } from "@/paraglide/messages.js";
import { useRouterState } from "@tanstack/react-router";
import { ListLoading } from "@/features/wiki-pages/list-page/loading";
import { ListLoadError } from "@/features/wiki-pages/list-page/states";
import { useListLayout } from "@/features/wiki-pages/list-page/use-list-layout";
import { miscellaneousSearchSchema, sortOptions } from "./search";
import { miscellaneousTableColumns } from "./table-columns";
import { title, listPresentation, miscellaneousTabs } from "./list-presentation";

export function MiscellaneousLoading() {
  const raw = useRouterState({ select: (state) => state.location.search });
  const search = miscellaneousSearchSchema.parse(raw);
  const query = search[search.tab];
  const { layout } = useListLayout(search.layout);
  const presentation = listPresentation(search.tab);
  return (
    <ListLoading
      selectedFilters={query.qualities}
      tabs={miscellaneousTabs()}
      view={search.tab}
      {...presentation}
      columns={miscellaneousTableColumns()}
      toolbar={{
        title: title(),
        layout,
        searchLabel: presentation.searchLabel,
        placeholder: presentation.placeholder,
        query: query.q,
        sort: { value: query.sort, options: sortOptions() },
      }}
    />
  );
}

export function MiscellaneousLoadError({ onRetry }: { onRetry: () => void }) {
  return <ListLoadError title={m.list_load_error({ title: title() })} onRetry={onRetry} />;
}
