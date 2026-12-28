import type { ShopId } from "@loomix/schema/catalog";
import { guidePages } from "../handbook/guide-pages.ts";

export const jellyItemId = 200006;
export const jellyGuides = [guidePages.bazaar, guidePages.magicWheel];

export function shopGuides(shop: ShopId, category: string) {
  if (shop === "neighborWardrobe") return [guidePages.wardrobe];
  if (shop === "loomixMart") return [guidePages.shopping, guidePages.wishlist];
  if (shop !== "glennsGoods") return [];
  if (category === "dishes") return [guidePages.selling, guidePages.proficiency];
  if (category && category !== "plants") return [guidePages.selling];
  return [
    guidePages.selling,
    guidePages.market,
    guidePages.forecast,
    guidePages.comparing,
    guidePages.harvestPeriod,
  ];
}
