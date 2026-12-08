import type { CatalogEntrySummary, CategorizedRecord } from "../data/entry";
import type { ItemOf } from "@loomix/schema/catalog";
import type { CardView } from "../cards/data";

export type DressUpItem = CategorizedRecord & {
  colors: string[] | null;
  materials: string[] | null;
  styles: string[] | null;
};

export type ToolSkin = DressUpItem & Pick<ItemOf<"dressUp">, "acquisitionHints">;

export type DressUpAppearance = CategorizedRecord & { unlockCards: CardView[] };

export type NeighborOutfitItem = CategorizedRecord &
  Pick<ItemOf<"neighborOutfit">, "bodyTypes"> & { priceLabel: string | null };

export type DressUpOutfit = CatalogEntrySummary & {
  outfitName: string | null;
  componentIds: number[] | null;
};
