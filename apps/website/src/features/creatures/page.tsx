import { OmnidexList } from "@/features/omnidex/list";
import { cardSubtitle, displayValues } from "@/features/omnidex/display/display-values";
import { creatureSizeLabel } from "./size";
import type { CreaturesData } from "./data";
import { ItemDisplayCard } from "@/features/omnidex/display/item-display-card";
import { CreatureSeriesCard } from "./card";
import { createCreatureSeriesPreview } from "./series-preview";
import { queryCreatures } from "./query";
import { emptyQuery } from "./search";
import type { CreaturesSearch } from "./search";
import { creaturesTableColumns } from "./table-columns";
import { listPresentation } from "./list-presentation";

type SearchUpdate = CreaturesSearch | ((previous: CreaturesSearch) => CreaturesSearch);

export function CreaturesPage({
  data,
  search,
  onSearchChange,
}: {
  data: CreaturesData;
  search: CreaturesSearch;
  onSearchChange: (update: SearchUpdate, replace?: boolean) => Promise<void>;
}) {
  const preview = createCreatureSeriesPreview(search.view === "series" ? data.items : []);
  return (
    <OmnidexList
      presentation={listPresentation(search.view)}
      search={search}
      onSearchChange={onSearchChange}
      emptyQuery={emptyQuery}
      hasEntries={data[search.view].length > 0}
      result={queryCreatures(data, search.view, search)}
      columns={creaturesTableColumns(search.view, data, preview)}
      renderCard={(row) =>
        "classificationTags" in row ? (
          <ItemDisplayCard
            item={row}
            subtitle={cardSubtitle(
              search.sort.includes("Size-") ? creatureSizeLabel(row.size) : null,
              displayValues(row.habitat),
              displayValues(row.activeTimes),
            )}
          />
        ) : (
          <CreatureSeriesCard series={row} {...preview(row)} />
        )
      }
    />
  );
}
