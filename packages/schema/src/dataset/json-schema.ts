import { z } from "zod";
import { PurchaseOfferSchema } from "../catalog/purchase.ts";
import { AreaLoadSchema } from "../catalog/items.ts";
import { DatasetSchema, type Dataset } from "./index.ts";

export const datasetSections = {
  context: "Dataset identity, format version and language.",
  source: "Game version and source revisions.",
  catalog:
    "Items, collections, card sets, shops, purchase offers, sell prices, collection rewards and display-only prizes.",
  lifeGuide:
    "Life Guide categories and ordered tutorial pages with keyboard and touch instructions.",
  gameplayTags: "Gameplay tags and their hierarchy. Items list direct tags only.",
  construction:
    "Outdoor area load limit on the home planet, roads, decal groups and individual decals.",
  neighbors: "Neighbor profiles, keepsakes, exclusive rewards and unlock conditions.",
  themeSeasons:
    "Seasonal events, regional schedules, participation requirements, stories, pass benefits and rewards.",
  starsea: "Regions, islets and map icon styles.",
  vignettes: "Vignette templates and fallback items.",
  hairDyeing: "Hair dye colors and formulas.",
  fertilizerBlend: "Fertilizer ingredients, effects and level thresholds.",
  conceptIcons: "Optional icon references for game concepts.",
} satisfies Record<keyof Dataset, string>;

export function datasetJsonSchema() {
  const metadata = z.registry<{ description: string }>();
  for (const key of Object.keys(datasetSections) as (keyof Dataset)[])
    metadata.add(DatasetSchema.shape[key], { description: datasetSections[key] });
  metadata.add(AreaLoadSchema, {
    description:
      "Base area load of this placed or growing entity. Null means no matching configuration. For plants this field applies only to growth stages.",
  });
  const guidePage = DatasetSchema.shape.lifeGuide.shape.pages.element.shape;
  metadata.add(guidePage.categoryId, { description: "References lifeGuide.categories[].id." });
  metadata.add(guidePage.groupId, { description: "Identifies an article within its category." });
  metadata.add(guidePage.page, { description: "One-based page number within this article." });
  metadata.add(guidePage.touch, {
    description: "Touch instructions for this language. Use keyboard when null.",
  });
  const offer = PurchaseOfferSchema.shape;
  metadata.add(offer.shopId, {
    description: "Shop offering the item. References catalog.shops[].id.",
  });
  metadata.add(offer.deliveredItemId, {
    description: "Item received. References catalog.items[].id.",
  });
  metadata.add(offer.currencyItemId, {
    description: "Item used as currency. References catalog.items[].id.",
  });
  metadata.add(offer.sources, {
    description:
      "Each source pairs a purchase method with a shop level and its location. onDisplay indicates an in-store display. tabIds reference the shop's tabs. An empty tab list alone does not identify a display.",
  });
  return z.toJSONSchema(DatasetSchema, { target: "draft-2020-12", io: "input", metadata });
}
