import { loadOmnidexIndexes } from "../data/load";
import type { OmnidexIndexes } from "../data/indexes";
import type {
  AppearanceUnlockCard,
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
  image,
  purchaseQuotes,
  base,
  tagsFor,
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
  const unlockCards = new Map<number, AppearanceUnlockCard[]>();
  for (const item of catalog.items) {
    if (item.kind === "appearanceUnlockCard") {
      const background = item.front ? image(item.front.background) : null;
      if (item.front && !background)
        throw new Error(`Missing appearance unlock card background ${item.id}`);
      const group = unlockCards.get(item.unlocksAppearanceId) ?? [];
      group.push({
        id: item.id,
        name: item.name,
        background,
        shops: purchaseQuotes.get(item.id) ?? [],
        acquisitionHints: item.acquisitionHints,
      });
      unlockCards.set(item.unlocksAppearanceId, group);
    }
  }
  for (const item of listed) {
    switch (item.kind) {
      case "dressUp": {
        const row: DressUpItem = {
          ...base(item),
          category: item.category,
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
          category: item.category,
          unlockCards: unlockCards.get(item.id) ?? [],
        });
        break;
      case "neighborOutfit":
        data.neighborOutfit.push({
          ...base(item),
          category: item.category,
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

export async function loadDressUp() {
  return projectDressUp(await loadOmnidexIndexes());
}
