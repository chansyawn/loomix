import { nameSort } from "@/features/wiki-pages/list-page/sort";
import { m } from "@/paraglide/messages.js";
import { useRouterState } from "@tanstack/react-router";
import { ListLoading } from "@/features/wiki-pages/list-page/loading";
import { ListPage } from "@/features/wiki-pages/list-page/page";
import { ListChoiceFilter } from "@/features/wiki-pages/list-page/choice-filter";
import { ListToolbar } from "@/features/wiki-pages/list-page/toolbar";
import { useLayoutValue } from "@/features/wiki-pages/list-page/use-list-layout";
import { starseaLayout } from "./preferences";
import { PageLoadError } from "@/features/wiki-pages/page-states";
import { Skeleton } from "@/ui/components/skeleton";
import { isletColumns, StarseaLayoutToggle, starseaListPresentation } from "./list-presentation";
import { starseaSearchSchema } from "./search";

export function StarseaListLoading() {
  const search = starseaSearchSchema.parse(
    useRouterState({ select: (state) => state.location.search }),
  );
  const layout = useLayoutValue(starseaLayout, search.layout);
  const { toolbar, grid, card, choice } = starseaListPresentation();
  const controls = {
    ...toolbar,
    layoutToggle: <StarseaLayoutToggle layout={layout} />,
    query: search.q,
    filters: <ListChoiceFilter {...choice} value={search.scope} disabled />,
  };
  if (layout === "map") {
    return (
      <ListPage layout="grid" title={toolbar.title} tabPlaceholder loading>
        <ListToolbar {...controls} summary={{ total: null, selectedCount: search.scope ? 1 : 0 }} />
        <Skeleton className="h-[clamp(300px,54dvh,560px)]" />
      </ListPage>
    );
  }
  return (
    <ListLoading
      tabPlaceholder
      selectedFilters={[search.scope].filter(Boolean)}
      grid={grid}
      card={card}
      columns={isletColumns(search.region === null)}
      toolbar={{
        ...controls,
        layout,
        sort: { value: search.sort, options: nameSort.options() },
      }}
    />
  );
}

export function StarseaError() {
  return <PageLoadError title={m.starsea_error()} />;
}
