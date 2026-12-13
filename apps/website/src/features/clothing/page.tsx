import { OmnidexList } from "@/features/omnidex/list";
import type { ClothingData } from "./data";
import { ClothingOutfitCard } from "./card";
import { ItemDisplayCard } from "@/features/omnidex/display/item-display-card";
import { queryClothing } from "./query";
import { emptyQuery } from "./search";
import type { ClothingSearch } from "./search";
import { clothingTableColumns } from "./table-columns";
import { listPresentation } from "./list-presentation";
import { cardSubtitle, displayValues } from "@/features/omnidex/display/display-values";

type SearchUpdate = ClothingSearch | ((previous: ClothingSearch) => ClothingSearch);

export function ClothingPage({
  data,
  search,
  onSearchChange,
}: {
  data: ClothingData & { viewCounts?: Record<ClothingSearch["view"], number> };
  search: ClothingSearch;
  onSearchChange: (update: SearchUpdate, replace?: boolean) => Promise<void>;
}) {
  return (
    <OmnidexList
      presentation={listPresentation(search.view)}
      search={search}
      onSearchChange={onSearchChange}
      emptyQuery={emptyQuery}
      count={(view) => data.viewCounts?.[view] ?? data[view].length}
      result={queryClothing(data, search.view, search)}
      columns={clothingTableColumns(search.view, data.outfits)}
      renderCard={(row) =>
        "componentIds" in row ? (
          <ClothingOutfitCard outfit={row} />
        ) : (
          <ItemDisplayCard
            item={row}
            subtitle={
              "acquisitionHints" in row
                ? displayValues(row.acquisitionHints)
                : "slotName" in row
                  ? row.slotName
                  : "classificationTags" in row
                    ? cardSubtitle(
                        row.classificationTags.at(-1)?.label,
                        "styles" in row ? displayValues(row.styles) : null,
                      )
                    : null
            }
          />
        )
      }
    />
  );
}
