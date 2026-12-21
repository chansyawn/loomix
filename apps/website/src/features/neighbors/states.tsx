import { layouts } from "@/features/wiki-pages/list-page/layout";
import { nameSort } from "@/features/wiki-pages/list-page/sort";
import { m } from "@/paraglide/messages.js";
import { useRouterState } from "@tanstack/react-router";
import { DetailPageLoading } from "@/features/wiki-pages/detail-page/layout";
import { Button } from "@/ui/components/button";
import { ListChoiceFilter } from "@/features/wiki-pages/list-page/choice-filter";
import { ListLoading } from "@/features/wiki-pages/list-page/loading";
import { PageLoadError, PageNotFound } from "@/features/wiki-pages/page-states";
import { useLayoutValue } from "@/features/wiki-pages/list-page/use-list-layout";
import { neighborColumns, neighborsListPresentation } from "./list-presentation";
import { NeighborsReturnLink } from "./navigation";
import { neighborsSearchSchema } from "./search";

export function NeighborDetailLoading() {
  return <DetailPageLoading label={m.neighbor_loading()} imageAspect="aspect-square" />;
}

export function NeighborsLoading() {
  const search = neighborsSearchSchema.parse(
    useRouterState({ select: (state) => state.location.search }),
  );
  const layout = useLayoutValue(layouts.neighbors, search.layout);
  const { toolbar, choice, grid, card } = neighborsListPresentation();
  return (
    <ListLoading
      selectedFilters={search.galaxy ? [search.galaxy] : []}
      grid={grid}
      card={card}
      columns={neighborColumns()}
      toolbar={{
        ...toolbar,
        layout,
        query: search.q,
        sort: { value: search.sort, options: nameSort.options() },
        filters: <ListChoiceFilter {...choice} options={[]} value="" disabled />,
      }}
    />
  );
}

export function NeighborsError() {
  return <PageLoadError title={m.neighbor_error()} />;
}
export function NeighborNotFound() {
  return (
    <PageNotFound
      title={m.neighbor_not_found()}
      action={
        <Button variant="primary" nativeButton={false} render={<NeighborsReturnLink />}>
          {m.back_to_neighbors()}
        </Button>
      }
    />
  );
}
