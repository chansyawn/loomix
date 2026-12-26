import { selectedFilterCount } from "../filters/filter-types";
import { useRouterState } from "@tanstack/react-router";
import { Skeleton } from "@/ui/components/skeleton";
import { ListPage } from "@/features/wiki-pages/list-page/page";
import { ListLoading } from "@/features/wiki-pages/list-page/loading";
import { ListToolbar } from "@/features/wiki-pages/list-page/toolbar";
import { omnidexTabLabels } from "../list-navigation";
import { rewardSearchLabel } from "../rewards/labels";
import { omnidexSearchSchema, filterKeys } from "./search";
import { omnidexColumns, omnidexListPresentation, omnidexTabs } from "./presentation";

export function OmnidexLoading() {
  const raw = useRouterState({ select: (state) => state.location.search });
  const search = omnidexSearchSchema.parse(raw);
  const { grid, card, title, searchLabel, options } = omnidexListPresentation();
  if (search.view === "rewards") {
    const keyword = rewardSearchLabel(search.scope);
    const collectionView = search.scope === "collections";
    const selectedCount =
      search.rewardIds.length +
      (collectionView
        ? search.memberKinds.length + search.themeSeasons.length
        : search.categories.length);
    return (
      <ListPage title={title} layout="grid" tabs={omnidexTabs()} view={search.scope} loading>
        <ListToolbar
          title={omnidexTabLabels[search.scope]()}
          searchLabel={keyword}
          searchPlaceholder={keyword}
          query={search.q}
          summary={{ total: null, selectedCount }}
        />
        {collectionView && <Skeleton className="h-10 @max-xl/page:hidden" />}
        <div className={collectionView ? "grid gap-3 py-2" : "grid gap-5 @3xl/page:grid-cols-2"}>
          {Array.from({ length: 6 }, (_, id) => (
            <Skeleton key={id} className={collectionView ? "h-13" : "h-48"} />
          ))}
        </div>
      </ListPage>
    );
  }
  return (
    <ListLoading
      tabs={omnidexTabs()}
      view={search.view}
      selectedCount={selectedFilterCount(search, filterKeys)}
      grid={grid}
      card={card}
      columns={omnidexColumns()}
      toolbar={{
        title,
        searchLabel,
        layout: search.layout,
        query: search.q,
        sort: { value: search.sort, options },
      }}
    />
  );
}
