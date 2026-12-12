import { projectTagFacet } from "@/features/omnidex/data/tag-facets";
import { readWebsiteView } from "@/features/resources/views";
import { clothingViewPaths } from "@loomix/schema/website-resources";
import type { OmnidexIndexes } from "@/features/omnidex/data/indexes";
import type {
  ClothingAppearance,
  ClothingItem,
  ClothingOutfit,
  NeighborOutfitItem,
  ToolSkin,
} from "./model";
import type { NamedImages } from "@/features/omnidex/data/concept-images";
import { clothingPartName } from "./part-icon";
import { purchasePriceSummary } from "@/features/omnidex/data/purchase-quotes";
import { isToolSkin } from "./tool-skin";
import type { View } from "./search";

export type ClothingData = {
  publicSlotIds?: readonly number[];
  partIcons?: NamedImages;
  outfits: ClothingOutfit[];
  items: ClothingItem[];
  appearances: ClothingAppearance[];
  neighborOutfit: NeighborOutfitItem[];
  toolSkins: ToolSkin[];
};
export type ClothingRow = ClothingData[View][number];

export function projectClothing({
  catalog,
  listed,
  icons,
  cards,
  purchaseQuotes,
  base,
  tagsFor,
  tagIndex,
}: OmnidexIndexes): ClothingData {
  const root = tagIndex.findByName("服装");
  const data: ClothingData = {
    partIcons: new Map(
      tagIndex.tags.flatMap((tag) => {
        if (tag.parentId !== root?.id) return [];
        const icon = icons.clothingParts.byName.get(clothingPartName(tag.internalName));
        return icon ? [[String(tag.id), icon] as const] : [];
      }),
    ),
    items: [],
    toolSkins: [],
    appearances: [],
    neighborOutfit: [],
    outfits: [],
  };
  for (const item of listed) {
    switch (item.kind) {
      case "clothing": {
        const row: ClothingItem = {
          ...base(item),
          classificationTags: projectTagFacet(tagIndex, item.tagIds, "服装"),
          colors: tagsFor(item, "colors"),
          materialTags: tagsFor(item, "materialTags"),
          styles: tagsFor(item, "styles"),
        };
        if (isToolSkin(item)) {
          data.toolSkins.push({ ...row, acquisitionHints: item.acquisitionHints });
        } else {
          data.items.push(row);
        }
        break;
      }
      case "appearance":
        data.appearances.push({
          ...base(item),
          classificationTags: projectTagFacet(tagIndex, item.tagIds, "服装"),
          unlockCards: cards.byTarget.get(item.id) ?? [],
        });
        break;
      case "neighborOutfit":
        data.neighborOutfit.push({
          ...base(item),
          slotId: item.slotId,
          slotName: item.slotName,
          bodyTypes: item.bodyTypes,
          priceLabel: purchasePriceSummary(purchaseQuotes.get(item.id)),
        });
        break;
    }
  }
  data.outfits = catalog.collections
    .filter((group) => group.memberKind === "clothing")
    .map((group) => ({ ...base(group), outfitName: group.name, componentIds: group.memberIds }));
  return data;
}

export function projectClothingView(
  data: ClothingData,
  view: View,
  publicSlotIds?: ReadonlySet<number>,
) {
  const { items, outfits, appearances, neighborOutfit, toolSkins, partIcons } = data;
  return {
    items: view === "items" ? items : [],
    outfits: view === "items" || view === "outfits" ? outfits : [],
    appearances: view === "appearances" ? appearances : [],
    publicSlotIds: publicSlotIds && [...publicSlotIds],
    neighborOutfit: view === "neighborOutfit" ? neighborOutfit : [],
    toolSkins: view === "toolSkins" ? toolSkins : [],
    partIcons,
    viewCounts: {
      items: items.length,
      outfits: outfits.length,
      appearances: appearances.length,
      neighborOutfit: neighborOutfit.length,
      toolSkins: toolSkins.length,
    },
  };
}

export async function loadClothing(
  view: View,
): Promise<ClothingData & { viewCounts?: Record<View, number> }> {
  return readWebsiteView<ReturnType<typeof projectClothingView>>(clothingViewPaths[view]);
}
