import { selectedFilterCount } from "../filters/filter-types";
import { useRouterState } from "@tanstack/react-router";
import { ListLoading } from "@/features/wiki-pages/list-page/loading";
import { omnidexSearchSchema, filterKeys } from "./search";
import { omnidexColumns, omnidexListPresentation } from "./presentation";

export function OmnidexLoading() {
  const raw = useRouterState({ select: (state) => state.location.search });
  const search = omnidexSearchSchema.parse(raw);
  const { grid, card, title, searchLabel, options } = omnidexListPresentation();
  return (
    <ListLoading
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
