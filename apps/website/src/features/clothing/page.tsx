import { OmnidexList } from "@/features/omnidex/list";
import { loadClothing, type ClothingData } from "./data";
import { indexCollectionMembers } from "@/features/omnidex/data/membership";
import { useResource } from "@/features/resources/use-resource";
import { layouts } from "@/features/wiki-pages/list-page/layout";
import { useLayoutValue } from "@/features/wiki-pages/list-page/use-list-layout";
import { ClothingOutfitCard } from "./card";
import { ItemDisplayCard } from "@/features/omnidex/display/item-display-card";
import { queryClothing } from "./query";
import { emptyQuery } from "./search";
import type { ClothingSearch } from "./search";
import { clothingTableColumns } from "./table-columns";
import { listPresentation } from "./list-presentation";
import { cardSubtitle, displayValues } from "@/features/omnidex/display/display-values";

type SearchUpdate = ClothingSearch | ((previous: ClothingSearch) => ClothingSearch);

async function loadOutfitMembers() {
  const { data } = await loadClothing("items");
  return indexCollectionMembers(data.outfits, (group) => group.componentIds, data.items);
}

export function ClothingPage({
  data,
  search,
  onSearchChange,
}: {
  data: ClothingData;
  search: ClothingSearch;
  onSearchChange: (update: SearchUpdate, replace?: boolean) => Promise<void>;
}) {
  const layout = useLayoutValue(layouts.omnidex, search.layout);
  const members = useResource(
    search.view === "outfits" && layout === "table" ? loadOutfitMembers : undefined,
  );
  return (
    <OmnidexList
      presentation={listPresentation(search.view)}
      search={search}
      onSearchChange={onSearchChange}
      emptyQuery={emptyQuery}
      hasEntries={data[search.view].length > 0}
      result={queryClothing(data, search.view, search)}
      columns={clothingTableColumns(search.view, data.outfits, members)}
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
