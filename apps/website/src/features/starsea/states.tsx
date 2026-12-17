import { nameSort } from "@/features/wiki-pages/list-page/sort";
import { m } from "@/paraglide/messages.js";
import { useRouterState } from "@tanstack/react-router";
import { ListLoading } from "@/features/wiki-pages/list-page/loading";
import { ListPage } from "@/features/wiki-pages/list-page/page";
import { ListToolbar } from "@/features/wiki-pages/list-page/toolbar";
import { useLocalPreference } from "@/lib/local-preference";
import { starseaLayout } from "./preferences";
import { PageLoadError } from "@/features/wiki-pages/page-states";
import { Skeleton } from "@/ui/components/skeleton";
import { isletColumns, StarseaLayoutToggle, starseaListPresentation } from "./list-presentation";
import { starseaSearchSchema } from "./search";

export function StarseaListLoading() {
  const search = starseaSearchSchema.parse(
    useRouterState({ select: (state) => state.location.search }),
  );
  const preference = useLocalPreference(starseaLayout);
  const layout = search.layout ?? preference;
  const { toolbar, grid, card } = starseaListPresentation();
  const controls = {
    ...toolbar,
    layoutToggle: <StarseaLayoutToggle layout={layout} />,
    query: search.q,
    filters: <Skeleton aria-hidden="true" className="h-8 w-full max-w-2xl" />,
  };
  if (layout === "map") {
    return (
      <ListPage layout="grid" title={toolbar.title} loading>
        <Skeleton className="h-8 max-w-lg" />
        {search.region && <Skeleton className="h-32" />}
        <Skeleton className="h-20 max-w-md" />
        <ListToolbar {...controls} disabled />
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
