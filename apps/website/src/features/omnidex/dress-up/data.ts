import { projectTagFacet } from "../data/tag-facets";
import { readWebsiteView } from "@/features/resources/views";
import { dressUpViewPaths } from "@loomix/schema/website-resources";
import type { OmnidexIndexes } from "../data/indexes";
import type {
  DressUpAppearance,
  DressUpItem,
  DressUpOutfit,
  NeighborOutfitItem,
  ToolSkin,
} from "./model";
import type { NamedImages } from "../data/concept-images";
import { purchasePriceSummary } from "../data/purchase-quotes";
import { isToolSkin } from "./tool-skin";
import type { View } from "./search";

export type DressUpData = {
  publicSlotIds?: readonly number[];
  categoryIcons?: NamedImages;
  partIcons?: NamedImages;
  outfits: DressUpOutfit[];
  items: DressUpItem[];
  appearances: DressUpAppearance[];
  neighborOutfit: NeighborOutfitItem[];
  toolSkins: ToolSkin[];
};
export type DressUpRow = DressUpData[View][number];

export function projectDressUp({
  catalog,
  listed,
  icons,
  cards,
  purchaseQuotes,
  base,
  tagsFor,
  tagIndex,
}: OmnidexIndexes): DressUpData {
  const data: DressUpData = {
    categoryIcons: icons.tabs.get(5)?.byName,
    partIcons: icons.dressUpParts.byName,
    items: [],
    toolSkins: [],
    appearances: [],
    neighborOutfit: [],
    outfits: [],
  };
  for (const item of listed) {
    switch (item.kind) {
      case "dressUp": {
        const row: DressUpItem = {
          ...base(item),
          classificationTags: projectTagFacet(tagIndex, item.tagIds, "服装"),
          colors: tagsFor(item, "colors"),
          materials: tagsFor(item, "materials"),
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
    .filter((group) => group.memberKind === "dressUp")
    .map((group) => ({ ...base(group), outfitName: group.name, componentIds: group.memberIds }));
  return data;
}

export function projectDressUpView(
  data: DressUpData,
  view: View,
  publicSlotIds?: ReadonlySet<number>,
) {
  const { items, outfits, appearances, neighborOutfit, toolSkins, categoryIcons, partIcons } = data;
  return {
    items: view === "items" ? items : [],
    outfits: view === "items" || view === "outfits" ? outfits : [],
    appearances: view === "appearances" ? appearances : [],
    publicSlotIds: publicSlotIds && [...publicSlotIds],
    neighborOutfit: view === "neighborOutfit" ? neighborOutfit : [],
    toolSkins: view === "toolSkins" ? toolSkins : [],
    categoryIcons,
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

export async function loadDressUp(
  view: View,
): Promise<DressUpData & { viewCounts?: Record<View, number> }> {
  return readWebsiteView<ReturnType<typeof projectDressUpView>>(dressUpViewPaths[view]);
}
