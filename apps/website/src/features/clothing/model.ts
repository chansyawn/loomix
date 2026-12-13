import type { Choice } from "@/features/omnidex/filters/filter-types";
import type { OmnidexEntrySummary, TaggedRecord } from "@/features/omnidex/data/entry";
import type { ItemOf } from "@loomix/schema/catalog";
import type { CardView } from "@/features/omnidex/cards/data";

export type ClothingItem = TaggedRecord & {
  colors: Choice[] | null;
  materialTags: Choice[] | null;
  styles: Choice[] | null;
};

export type ToolSkin = ClothingItem & Pick<ItemOf<"clothing">, "acquisitionHints">;

export type ClothingAppearance = TaggedRecord & { unlockCards: CardView[] };

export type NeighborOutfitItem = OmnidexEntrySummary &
  Pick<ItemOf<"neighborOutfit">, "bodyTypes" | "slotId" | "slotName"> & {
    priceLabel: string | null;
  };

export type ClothingOutfit = OmnidexEntrySummary & {
  outfitName: string | null;
  componentIds: number[] | null;
};
