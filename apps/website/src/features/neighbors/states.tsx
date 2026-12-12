import { m } from "@/paraglide/messages.js";
import { useRouter, useRouterState } from "@tanstack/react-router";
import { DetailPageLoading } from "@/features/wiki-pages/detail-page/layout";
import { Button } from "@/ui/components/button";
import { PageNotFound } from "@/features/wiki-pages/page-not-found";
import { ListChoiceFilter } from "@/features/wiki-pages/list-page/choice-filter";
import { ListLoading } from "@/features/wiki-pages/list-page/loading";
import { ListLoadError } from "@/features/wiki-pages/list-page/states";
import { useListLayout } from "@/features/wiki-pages/list-page/use-list-layout";
import { neighborColumns, neighborsListPresentation } from "./list-presentation";
import { NeighborsReturnLink } from "./navigation";
import { neighborSort, neighborsSearchSchema } from "./search";

export function NeighborDetailLoading() {
  return <DetailPageLoading label={m.neighbor_loading()} imageAspect="aspect-square" />;
}

export function NeighborsLoading() {
  const search = neighborsSearchSchema.parse(
    useRouterState({ select: (state) => state.location.search }),
  );
  const { layout } = useListLayout(search.layout);
  const { toolbar, choice, grid, card } = neighborsListPresentation();
  return (
    <ListLoading
      selectedFilters={[]}
      grid={grid}
      card={card}
      columns={neighborColumns()}
      toolbar={{
        ...toolbar,
        layout,
        query: search.q,
        sort: { value: search.sort, options: neighborSort.options() },
        filters: <ListChoiceFilter {...choice} options={[]} value="" disabled />,
      }}
    />
  );
}

export function NeighborsError() {
  const router = useRouter();
  return <ListLoadError title={m.neighbor_error()} onRetry={() => void router.invalidate()} />;
}
export function NeighborNotFound() {
  return (
    <PageNotFound
      title={m.neighbor_not_found()}
      action={
        <Button nativeButton={false} render={<NeighborsReturnLink />}>
          {m.back_to_neighbors()}
        </Button>
      }
    />
  );
}
