import { datasetFixture } from "../../../../../packages/schema/tests/fixture.ts";
import { emptyCatalog } from "../schema.ts";
import type { ClientReadRecords } from "../model.ts";
import { emptyHairDyeing } from "@loomix/schema/hair-dyeing";

export function clientReadRecordsFixture(datasetId = "c".repeat(64)): ClientReadRecords {
  const dataset = datasetFixture();
  return {
    neighborImages: [],
    clientIcons: {
      effects: [],
      cookware: [],
      difficulties: [],
      habits: [],
      giftPreferences: [],
      omnidexTabs: [],
      furnitureCategories: [],
      clothingParts: [],
      fertilizer: [],
      dishes: [],
    },
    vignettes: { templates: [], candidates: [], proofs: [], rows: [] },
    fertilizerBlend: { data: dataset.fertilizerBlend, proofs: [], unverifiedItemIds: [] },
    hairDyeing: {
      data: { ...emptyHairDyeing(), colorGroups: [], colorBlocks: [] },
      proofs: [],
      diagnostics: { hairstyles: [], colorGroups: [] },
    },
    context: { ...dataset.context, datasetId },
    source: dataset.source,
    gameplayTags: dataset.gameplayTags,
    catalog: {
      items: [],
      collections: [],
      inspoBoxes: [],
      shops: [],
      purchaseOffers: [],
      recyclePrices: [],
    },
    purchaseProofs: [],
    recycleProofs: [],
    ingredientItemIds: [],
    neighbors: {
      commonUnlocks: [],
      source: dataset.source,
      neighbors: [],
      stars: [],
      stories: [],
      giftPreferences: [],
    },
    starsea: {
      data: { regions: [], islets: [], iconStyles: [] },
      proofs: [],
      diagnostics: {
        regions: [],
        islets: [],
        encounters: [],
        iconStyles: [],
        resourceProfiles: [],
        resourceGroups: [],
      },
    },
    additionalImages: [],
    imageNeeds: [],
    imageObjects: [],
    proofs: [],
    recordProofs: [],
    detailProofs: [],
    plantProofs: [],
    neighborProofs: [],
    diagnostics: {
      purchases: {
        rows: [],
        giftRows: [],
        tvPageLinks: [],
        entrances: [],
        missingTvPages: [],
        emptyGroups: [],
      },
      recycling: { amountRows: [], starRules: [], mastery: [] },
      collection: {
        ...emptyCatalog(dataset.source),
        items: [],
        seeds: [],
        growths: [],
        details: [],
      },
      admissions: [],
      exclusions: [],
      investigation: {
        appearances: [],
        plants: [],
        details: [],
        acquisitionHints: { displayRows: [], hintRows: [] },
      },
      outsideMembers: [],
      cooking: [],
      cookingItemExclusions: [],
      appearanceUnlockDiagnostics: [],
      crafting: [],
      neighbors: [],
    },
  };
}
