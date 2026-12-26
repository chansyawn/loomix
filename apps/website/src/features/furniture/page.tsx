import { guidePages } from "@/features/handbook/guide-pages";
import { OmnidexList } from "@/features/omnidex/list";
import { cardSubtitle } from "@/features/omnidex/display/display-values";
import { formatFurnitureSize } from "./size";
import type { FurnitureItem } from "./model";
import type { FurnitureList } from "./data";
import { ItemDisplayCard } from "@/features/omnidex/display/item-display-card";
import { FurnitureSetCard } from "./card";
import { queryFurniture } from "./query";
import { emptyQuery } from "./search";
import type { FurnitureSearch } from "./search";
import { furnitureTableColumns } from "./table-columns";
import { listPresentation } from "./list-presentation";
import type { ListSearchChange } from "@/features/wiki-pages/list-page/layout";

export function FurniturePage({
  data,
  search,
  onSearchChange,
}: {
  data: FurnitureList;
  search: FurnitureSearch;
  onSearchChange: ListSearchChange<FurnitureSearch>;
}) {
  return (
    <OmnidexList
      presentation={listPresentation(search.view)}
      guides={[
        guidePages.creatingFurniture,
        guidePages.trackingMaterials,
        guidePages.furniturePlacement,
        guidePages.dyeingFurniture,
      ]}
      search={search}
      onSearchChange={onSearchChange}
      emptyQuery={emptyQuery}
      hasEntries={data[search.view].length > 0}
      result={queryFurniture(data, search.view, search)}
      columns={furnitureTableColumns(search.view, data)}
      renderCard={(row) =>
        "furnitureType" in row ? (
          <ItemDisplayCard
            item={row}
            subtitle={furnitureSubtitle(row, search.sort.startsWith("size-"))}
          />
        ) : (
          <FurnitureSetCard set={row} />
        )
      }
    />
  );
}
function furnitureSubtitle(row: Pick<FurnitureItem, "size" | "furnitureType">, sizeFirst: boolean) {
  const size = row.size && formatFurnitureSize(row.size);
  const type = row.furnitureType?.label;
  return sizeFirst ? cardSubtitle([size, type]) : cardSubtitle([type, size], "second");
}
