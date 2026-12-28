import { guidePages, type GuideTarget } from "@/features/handbook/guide-pages";
import type { PlantCultivation } from "@loomix/schema/website-resources";

export const flowerGuides = [guidePages.flowerBreeding, guidePages.flowerRegression];
const cropGuides = [guidePages.sowing, guidePages.watering, guidePages.transplanting];

export const plantingGuides = [
  ...cropGuides,
  guidePages.scarecrow,
  guidePages.largeCrops,
  guidePages.unusualCrops,
];

export function growthGuides(
  type: PlantCultivation | null,
  hasBreedingChapter = false,
): GuideTarget[] {
  if (!type) return [];
  switch (type) {
    case "fruitTree":
    case "tree":
      return [guidePages.treeSpacing, guidePages.transplanting];
    case "shrub":
      return [guidePages.transplanting];
    case "flower":
      return [
        guidePages.watering,
        guidePages.transplanting,
        ...(hasBreedingChapter ? [] : flowerGuides),
      ];
    case "largeCrop":
      return [guidePages.largeCrops, guidePages.watering];
    case "unusualCrop":
      return [guidePages.unusualCrops, guidePages.watering];
    case "kingCrop":
      return [guidePages.kingCrops, guidePages.largeCrops, guidePages.unusualCrops];
    case "colorfulKingCrop":
      return [guidePages.colorfulKingCrops, guidePages.kingCrops];
    case "crop":
      return cropGuides;
  }
}
