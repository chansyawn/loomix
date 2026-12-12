import { m } from "@/paraglide/messages.js";
import { useRouter, useRouterState } from "@tanstack/react-router";
import { DetailPageLoading } from "@/features/wiki-pages/detail-page/detail-page";
import { PageNotFound } from "@/features/wiki-pages/page-not-found";
import { ListLoading } from "@/features/wiki-pages/list-page/loading";
import { ListChoiceFilter } from "@/features/wiki-pages/list-page/choice-filter";
import { useListLayout } from "@/features/wiki-pages/list-page/use-list-layout";
import { ListLoadError } from "@/features/wiki-pages/list-page/states";
import { Button } from "@/ui/components/button";
import { VignetteReturnLink } from "./navigation";
import { vignetteColumns, vignetteListPresentation } from "./list-presentation";
import { vignetteSearchSchema } from "./search";

export function VignetteListLoading() {
  const search = vignetteSearchSchema.parse(
    useRouterState({ select: (state) => state.location.search }),
  );
  const { layout } = useListLayout(search.layout);
  const { toolbar, choice, options, grid, card } = vignetteListPresentation();
  return (
    <ListLoading
      selectedFilters={search.site ? [search.site] : []}
      grid={grid}
      card={card}
      columns={vignetteColumns()}
      toolbar={{
        ...toolbar,
        layout,
        query: search.q,
        filters: (
          <ListChoiceFilter {...choice} value={search.site ?? ""} options={options} disabled />
        ),
      }}
    />
  );
}

export function VignetteDetailLoading() {
  return (
    <DetailPageLoading
      label={m.vignettes_loading()}
      imageAspect="aspect-2/1"
      sectionTitle={m.vignette_requirements()}
    />
  );
}

export function VignetteError() {
  const router = useRouter();
  return <ListLoadError title={m.vignettes_error()} onRetry={() => void router.invalidate()} />;
}

export function VignetteNotFound() {
  return (
    <PageNotFound
      title={m.vignette_missing()}
      action={
        <Button nativeButton={false} render={<VignetteReturnLink />}>
          {m.back_to_vignettes()}
        </Button>
      }
    />
  );
}
