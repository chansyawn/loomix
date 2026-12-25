import { selectedFilterCount } from "../filters/filter-types";
import { useRouterState } from "@tanstack/react-router";
import { Skeleton } from "@/ui/components/skeleton";
import { ListPage } from "@/features/wiki-pages/list-page/page";
import { ListLoading } from "@/features/wiki-pages/list-page/loading";
import { omnidexSearchSchema, filterKeys } from "./search";
import { omnidexColumns, omnidexListPresentation, omnidexTabs } from "./presentation";

export function OmnidexLoading() {
  const raw = useRouterState({ select: (state) => state.location.search });
  const search = omnidexSearchSchema.parse(raw);
  const { grid, card, title, searchLabel, options } = omnidexListPresentation();
  if (search.view === "rewards")
    return (
      <ListPage title={title} layout="grid" tabs={omnidexTabs()} view={search.view} loading>
        <Skeleton className="my-3 h-9 w-full max-w-md" />
        <Skeleton className="mb-4 h-9 w-full" />
        <div className="grid gap-3">
          {Array.from({ length: 6 }, (_, id) => (
            <Skeleton key={id} className="h-20" />
          ))}
        </div>
      </ListPage>
    );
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
