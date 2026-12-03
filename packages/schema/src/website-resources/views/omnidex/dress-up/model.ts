import type { CatalogEntrySummary, CategorizedRecord } from "../data/entry.ts";
import type { ItemOf } from "@loomix/schema/catalog";
import type { ShopPurchaseQuotes } from "../data/purchase-quotes.ts";

export type DressUpItem = CategorizedRecord & {
  colors: string[] | null;
  materials: string[] | null;
  styles: string[] | null;
};

export type ToolSkin = DressUpItem & Pick<ItemOf<"dressUp">, "acquisitionHints">;

export interface AppearanceUnlockCard {
  id: number;
  name: string;
  background: string | null;
  shops: ShopPurchaseQuotes[];
  acquisitionHints: string[] | null;
}

export type DressUpAppearance = CategorizedRecord & { unlockCards: AppearanceUnlockCard[] };

export type NeighborOutfitItem = CategorizedRecord &
  Pick<ItemOf<"neighborOutfit">, "bodyTypes"> & { priceLabel: string | null };

export type DressUpOutfit = CatalogEntrySummary & {
  outfitName: string | null;
  componentIds: number[] | null;
};
