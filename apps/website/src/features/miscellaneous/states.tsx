import { m } from "@/paraglide/messages.js";
import { useRouterState } from "@tanstack/react-router";
import { ListLoading } from "@/features/wiki-pages/list-page/loading";
import { PageLoadError } from "@/features/wiki-pages/page-states";
import { useListLayout } from "@/features/wiki-pages/list-page/use-list-layout";
import { miscellaneousSearchSchema, sortOptions } from "./search";
import { miscellaneousTableColumns } from "./table-columns";
import { title, listPresentation, miscellaneousTabs } from "./list-presentation";

export function MiscellaneousLoading() {
  const raw = useRouterState({ select: (state) => state.location.search });
  const search = miscellaneousSearchSchema.parse(raw);
  const query = search;
  const { layout } = useListLayout();
  const presentation = listPresentation(search.view);
  return (
    <ListLoading
      selectedFilters={query.rarities}
      tabs={miscellaneousTabs()}
      view={search.view}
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

export function MiscellaneousLoadError() {
  return <PageLoadError title={m.list_load_error({ title: title() })} />;
}
