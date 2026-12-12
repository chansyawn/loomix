import { m } from "@/paraglide/messages.js";
import { useRouter, useRouterState } from "@tanstack/react-router";
import { PageNotFound } from "@/features/wiki-pages/page-not-found";
import { ListLoading } from "@/features/wiki-pages/list-page/loading";
import { useListLayout } from "@/features/wiki-pages/list-page/use-list-layout";
import { ListLoadError } from "@/features/wiki-pages/list-page/states";
import { Button } from "@/ui/components/button";
import { Skeleton } from "@/ui/components/skeleton";
import { StarseaReturnLink } from "./navigation";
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
  const router = useRouter();
  return <ListLoadError title={m.starsea_error()} onRetry={() => void router.invalidate()} />;
}

export function StarseaNotFound() {
  return (
    <PageNotFound
      title={m.islet_missing()}
      action={
        <Button nativeButton={false} render={<StarseaReturnLink />}>
          {m.back_to_starsea()}
        </Button>
      }
    />
  );
}
