import { m } from "@/paraglide/messages.js";
import { useRouterState } from "@tanstack/react-router";
import { ListLoading } from "@/features/wiki-pages/list-page/loading";
import { useListLayout } from "@/features/wiki-pages/list-page/use-list-layout";
import { PageLoadError } from "@/features/wiki-pages/page-states";
import { Skeleton } from "@/ui/components/skeleton";
import { isletColumns, starseaListPresentation } from "./list-presentation";
import { starseaSearchSchema } from "./search";

export function StarseaListLoading() {
  const search = starseaSearchSchema.parse(
    useRouterState({ select: (state) => state.location.search }),
  );
  const { layout } = useListLayout(search.layout);
  const { toolbar, grid, card } = starseaListPresentation();
  return (
    <ListLoading
      selectedFilters={search.region ? [search.region] : []}
      grid={grid}
      card={card}
      columns={isletColumns()}
      toolbar={{
        ...toolbar,
        layout,
        query: search.q,
        filters: <Skeleton aria-hidden="true" className="h-8 w-36" />,
      }}
    />
  );
}

export function StarseaError() {
  return <PageLoadError title={m.starsea_error()} />;
}
