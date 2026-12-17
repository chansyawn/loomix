import { nameSort } from "@/features/wiki-pages/list-page/sort";
import { m } from "@/paraglide/messages.js";
import { useRouterState } from "@tanstack/react-router";
import { ListLoading } from "@/features/wiki-pages/list-page/loading";
import { useLayoutValue } from "@/features/wiki-pages/list-page/use-list-layout";
import { PageLoadError } from "@/features/wiki-pages/page-states";
import { Skeleton } from "@/ui/components/skeleton";
import { isletColumns, starseaListPresentation } from "./list-presentation";
import { starseaSearchSchema } from "./search";

export function StarseaListLoading() {
  const search = starseaSearchSchema.parse(
    useRouterState({ select: (state) => state.location.search }),
  );
  const layout = useLayoutValue("starsea", search.layout);
  const { toolbar, grid, card } = starseaListPresentation();
  return (
    <ListLoading
      tabPlaceholder
      selectedFilters={[search.scope].filter(Boolean)}
      grid={grid}
      card={card}
      columns={isletColumns(search.region === null)}
      toolbar={{
        ...toolbar,
        layout,
        query: search.q,
        sort: { value: search.sort, options: nameSort.options() },
        filters: <Skeleton aria-hidden="true" className="h-8 w-full max-w-2xl" />,
      }}
    />
  );
}

export function StarseaError() {
  return <PageLoadError title={m.starsea_error()} />;
}
