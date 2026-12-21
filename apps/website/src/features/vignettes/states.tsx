import { layouts } from "@/features/wiki-pages/list-page/layout";
import { nameSort } from "@/features/wiki-pages/list-page/sort";
import { m } from "@/paraglide/messages.js";
import { useRouterState } from "@tanstack/react-router";
import { DetailPageLoading } from "@/features/wiki-pages/detail-page/layout";
import { ListLoading } from "@/features/wiki-pages/list-page/loading";
import { ListChoiceFilter } from "@/features/wiki-pages/list-page/choice-filter";
import { useLayoutValue } from "@/features/wiki-pages/list-page/use-list-layout";
import { PageLoadError, PageNotFound } from "@/features/wiki-pages/page-states";
import { Button } from "@/ui/components/button";
import { VignetteReturnLink } from "./navigation";
import { vignetteColumns, vignetteListPresentation } from "./list-presentation";
import { vignetteSearchSchema } from "./search";

export function VignetteListLoading() {
  const search = vignetteSearchSchema.parse(
    useRouterState({ select: (state) => state.location.search }),
  );
  const layout = useLayoutValue(layouts.vignettes, search.layout);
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
        sort: { value: search.sort, options: nameSort.options() },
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
  return <PageLoadError title={m.vignettes_error()} />;
}

export function VignetteNotFound() {
  return (
    <PageNotFound
      title={m.vignette_missing()}
      action={
        <Button variant="primary" nativeButton={false} render={<VignetteReturnLink />}>
          {m.back_to_vignettes()}
        </Button>
      }
    />
  );
}
