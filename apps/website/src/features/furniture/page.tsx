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

type SearchUpdate = FurnitureSearch | ((previous: FurnitureSearch) => FurnitureSearch);

export function FurniturePage({
  data,
  search,
  onSearchChange,
}: {
  data: FurnitureList;
  search: FurnitureSearch;
  onSearchChange: (update: SearchUpdate, replace?: boolean) => Promise<void>;
}) {
  return (
    <OmnidexList
      presentation={listPresentation(search.view)}
      search={search}
      onSearchChange={onSearchChange}
      emptyQuery={emptyQuery}
      hasEntries={data[search.view].length > 0}
      result={queryFurniture(data, search.view, search)}
      columns={furnitureTableColumns(search.view, data.sets)}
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
  return sizeFirst ? cardSubtitle(size, type) : cardSubtitle(type, size);
}
