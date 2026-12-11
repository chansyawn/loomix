import type { CatalogEntrySummary, TaggedRecord } from "../data/entry";
import type { ItemOf } from "@loomix/schema/catalog";
import type { CardView } from "../cards/data";

export type DressUpItem = TaggedRecord & {
  colors: string[] | null;
  materials: string[] | null;
  styles: string[] | null;
};

export type ToolSkin = DressUpItem & Pick<ItemOf<"dressUp">, "acquisitionHints">;

export type DressUpAppearance = TaggedRecord & { unlockCards: CardView[] };

export type NeighborOutfitItem = CatalogEntrySummary &
  Pick<ItemOf<"neighborOutfit">, "bodyTypes" | "slotId" | "slotName"> & {
    priceLabel: string | null;
  };

export type DressUpOutfit = CatalogEntrySummary & {
  outfitName: string | null;
  componentIds: number[] | null;
};
