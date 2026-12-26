import { guidePages } from "@/features/handbook/guide-pages";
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
import type { ListSearchChange } from "@/features/wiki-pages/list-page/layout";

export function CreaturesPage({
  data,
  search,
  onSearchChange,
}: {
  data: CreaturesData;
  search: CreaturesSearch;
  onSearchChange: ListSearchChange<CreaturesSearch>;
}) {
  const preview = createCreatureSeriesPreview(search.view === "series" ? data.items : []);
  return (
    <OmnidexList
      presentation={listPresentation(search.view)}
      guides={[
        guidePages.fishing,
        guidePages.catchingInsects,
        guidePages.beachcombing,
        guidePages.seasonAndWeather,
      ]}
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
            subtitle={cardSubtitle([
              search.sort.includes("Size-") ? creatureSizeLabel(row.size) : null,
              displayValues(row.habitat),
              displayValues(row.activeTimes),
            ])}
          />
        ) : (
          <CreatureSeriesCard series={row} {...preview(row)} />
        )
      }
    />
  );
}
