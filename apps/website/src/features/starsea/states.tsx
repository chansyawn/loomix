import { nameSort } from "@/features/wiki-pages/list-page/sort";
import { m } from "@/paraglide/messages.js";
import { useRouterState } from "@tanstack/react-router";
import { ListLoading } from "@/features/wiki-pages/list-page/loading";
import { ListPage } from "@/features/wiki-pages/list-page/page";
import { StarseaFilters } from "./filters";
import { ListToolbar } from "@/features/wiki-pages/list-page/toolbar";
import { PageLoadError } from "@/features/wiki-pages/page-states";
import { Skeleton } from "@/ui/components/skeleton";
import { isletColumns, StarseaLayoutToggle, starseaListPresentation } from "./list-presentation";
import { starseaSearchSchema } from "./search";
import styles from "./workspace.module.css";

export function StarseaListLoading() {
  const search = starseaSearchSchema.parse(
    useRouterState({ select: (state) => state.location.search }),
  );
  const { layout } = search;
  const { toolbar, grid, card } = starseaListPresentation();
  const selectedCount =
    [search.region, search.scope, search.resource, search.time].filter(Boolean).length +
    search.themeSeasons.length;
  const controls = {
    ...toolbar,
    layoutToggle: <StarseaLayoutToggle layout={layout} />,
    query: search.q,
    filters: <StarseaFilters search={search} />,
  };
  if (layout === "map") {
    return (
      <ListPage layout="grid" title={toolbar.title} loading>
        <ListToolbar {...controls} summary={{ total: null, selectedCount }} />
        <div className={styles.workspace}>
          <Skeleton className={styles.canvas} />
          <Skeleton className={styles.pendingPanel} />
        </div>
      </ListPage>
    );
  }
  return (
    <ListLoading
      selectedCount={selectedCount}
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
