import { guidePages } from "@/features/handbook/guide-pages";
import { m } from "@/paraglide/messages.js";
import { OmnidexList } from "@/features/omnidex/list";
import { cardSubtitle } from "@/features/omnidex/display/display-values";
import { areaLoadSubtitle } from "@/features/omnidex/display/area-load";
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
      renderCard={(row, sort) =>
        "furnitureType" in row ? (
          <ItemDisplayCard item={row} subtitle={furnitureSubtitle(row, sort)} />
        ) : (
          <FurnitureSetCard set={row} />
        )
      }
    />
  );
}

function furnitureSubtitle(
  row: Pick<FurnitureItem, "size" | "furnitureType" | "areaLoad">,
  sort: FurnitureSearch["sort"],
) {
  const size = row.size && formatFurnitureSize(row.size);
  const type = row.furnitureType?.label;
  const load = areaLoadSubtitle(row.areaLoad, sort);
  if (load) return cardSubtitle([size ?? type, load], "second");
  return sort.startsWith("size-")
    ? cardSubtitle([size ?? m.missing(), type])
    : cardSubtitle([type, size], "second");
}
