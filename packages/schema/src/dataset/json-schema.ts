import { z } from "zod";
import {
  DiggingTriggerSchema,
  GatheringProbabilityReferenceSchema,
  GatheringRewardSchema,
} from "../catalog/gathering.ts";
import { AreaLoadSchema, CropMarketRangeSchema, GiftBoxSchema } from "../catalog/items.ts";
import { HangoutGameSchema, HangoutRewardsSchema } from "../catalog/hangouts.ts";
import { PurchaseOfferSchema } from "../catalog/purchase.ts";
import { DatasetSchema, type Dataset } from "./index.ts";

export const datasetSections = {
  context: "Dataset identity, format version and language.",
  source: "Game version and source revisions.",
  catalog:
    "Items, gathering, gift box and neighbor minigame rewards, collections, card sets, shops, purchase offers, sell prices, cooking mastery bonuses, collection rewards and display-only prizes.",
  lifeGuide:
    "Life Guide categories and ordered tutorial pages with keyboard and touch instructions and video references.",
  gameplayTags: "Gameplay tags and their hierarchy. Items list direct tags only.",
  construction:
    "Outdoor area load limit on the home planet, roads, decal groups and individual decals.",
  neighbors: "Neighbor profiles, keepsakes, exclusive rewards and unlock conditions.",
  themeSeasons:
    "Seasonal events, regional schedules, participation requirements, stories, pass benefits and rewards.",
  starsea: "Regions, islets, map icon styles, regional creature pools and flower colors.",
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
  metadata.add(CropMarketRangeSchema, {
    description:
      "Configured reference range of buyback prices for this crop variant in the daily crop market. Values are in the same currency as Glenn's regular sell price. An absent range means no configuration was found. It does not indicate current availability.",
  });
  metadata.add(guidePage.categoryId, { description: "References lifeGuide.categories[].id." });
  metadata.add(guidePage.groupId, { description: "Identifies an article within its category." });
  metadata.add(guidePage.page, { description: "One-based page number within this article." });
  metadata.add(guidePage.keyboard.shape.video, {
    description: "Source video SHA-256. Matches assetId in the release's video-inventory.json.",
  });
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
  metadata.add(DatasetSchema.shape.catalog.shape.cookingMastery, {
    description:
      "Proficiency levels in order. saleBonusBasisPoints is the configured selling bonus in ten-thousandths. Null records an unspecified base bonus. Ingredient-priced dishes have no fixed amount.",
  });
  metadata.add(DatasetSchema.shape.catalog.shape.gathering, {
    description:
      "Mining and felling target an item. gatherCount is the usual number of hits per deposit or daily harvests per tree. Felling excludes fruit. Each digging rule has its own trigger and reward list.",
  });
  metadata.add(DiggingTriggerSchema, {
    description:
      "Regular mounds unlock at the specified Luca Arbor level. storyLevel identifies the meteor shower storyline. Ending the party changes mound spawns for the rest of that day.",
  });
  metadata.add(GatheringProbabilityReferenceSchema, {
    description:
      "When present, the chance per draw uses base weights. Special mineral drops or Inspo Card limits may change the actual outcome.",
  });
  metadata.add(GatheringRewardSchema.shape.itemId, {
    description:
      "References catalog.items[].id. Different quantities of the same item are separate outcomes.",
  });
  metadata.add(GatheringRewardSchema.shape.weight, {
    description:
      "Relative weight for one draw within this group, or null across the group when extra conditions are unresolved.",
  });
  const box = GiftBoxSchema.shape;
  metadata.add(box.rewards.element.shape.itemId, {
    description: "Possible reward. References the item or card itself in catalog.items[].id.",
  });
  metadata.add(box.rewards.element.shape.weight, {
    description: "Relative selection weight within this box.",
  });
  metadata.add(box.sources, {
    description:
      "Extra ways to obtain this box. Item IDs identify the gift sent by a visitor or the box containing this one. See catalog.purchaseOffers for confirmed prices and catalog.hangoutGames for minigame rewards.",
  });
  metadata.add(HangoutRewardsSchema.element.shape.itemId, {
    description: "One possible reward for this match outcome. References catalog.items[].id.",
  });
  metadata.add(HangoutRewardsSchema.element.shape.weight, {
    description: "Relative selection weight within this game's win, draw or lose list.",
  });
  metadata.add(HangoutGameSchema.options[1].shape.reward.shape.itemId, {
    description:
      "Gift box received directly for participating in treasure hunting. References catalog.items[].id.",
  });
  const starsea = DatasetSchema.shape.starsea.shape;
  metadata.add(starsea.islets.element.shape.lockedHour, {
    description: "Fixed hour in the enabled scene environment. 0 is night and 12 is day.",
  });
  metadata.add(starsea.flowerSpawns.element.shape.id, {
    description: "References a flower collection in catalog.collections[].id.",
  });
  metadata.add(starsea.flowerSpawns.element.shape.itemIds, {
    description:
      "Harvested flower IDs in resource tier order. The fourth tier repeats the third. The mapping of colors to landing levels is inferred.",
  });
  const spawns = starsea.regions.element.shape.creatureSpawns;
  metadata.add(spawns, {
    description:
      "Regional pools inferred from islet lists, creature records and collections. Use displayedCreatureIds for individual islets. The scene hour suggests which pool applies.",
  });
  metadata.add(spawns.element.shape.tagId, { description: "References gameplayTags.tags[].id." });
  const candidate = spawns.element.shape.candidates.element.shape;
  metadata.add(candidate.itemId, { description: "References a creature in catalog.items[].id." });
  metadata.add(candidate.weights, {
    description:
      "Relative weights for three resource tiers, in order. Normalize each tier over the entire pool. The mapping to landing levels is inferred.",
  });
  metadata.add(candidate.vignetteId, {
    description:
      "References vignettes.templates[].id when the pool checks for a restored vignette. The effect of an unmet condition is unknown.",
  });
  return z.toJSONSchema(DatasetSchema, { target: "draft-2020-12", io: "input", metadata });
}
