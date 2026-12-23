import { useRouterState } from "@tanstack/react-router";
import { ListLoading } from "@/features/wiki-pages/list-page/loading";
import { omnidexSearchSchema, filterKeys, sortOptions } from "./search";
import { omnidexColumns, omnidexListPresentation } from "./presentation";

export function OmnidexLoading() {
  const raw = useRouterState({ select: (state) => state.location.search });
  const search = omnidexSearchSchema.parse(raw);
  const { grid, card, toolbar } = omnidexListPresentation();
  return (
    <ListLoading
      selectedFilters={filterKeys.flatMap((key) => search[key])}
      grid={grid}
      card={card}
      columns={omnidexColumns()}
      toolbar={{
        ...toolbar,
        layout: search.layout,
        query: search.q,
        sort: { value: search.sort, options: sortOptions() },
      }}
    />
  );
}
