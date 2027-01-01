import assert from "node:assert/strict";
import path from "node:path";
import type { readCandidate } from "./bundle.ts";
import { readClientRecords } from "./source/read-client-records.ts";
import { readVignetteDiscovery } from "./source/vignettes/inputs.ts";
import { readGlennsShopUi } from "./source/catalog/purchases/glenns-ui.ts";
import { readDiggingRules } from "./source/catalog/digging.ts";
import { readFixedConfig } from "./source/decode/config-assets.ts";
import { verifyAreaLoads } from "../verify/area-load.ts";
import { Tables, indexTables } from "./source/decode/tables.ts";
import { decodeTextMap } from "./source/decode/textmap.ts";
import { ObbReader } from "./source/decode/obb.ts";
import { readJson } from "../workflow/json.ts";
import { verifyUnlinkedPatterns } from "../verify/construction.ts";
import { verifyCatalogSources } from "../verify/catalog.ts";
import { verifyCatalogReferences } from "../verify/catalog-references.ts";
import { verifyAppearanceUnlockCards } from "../verify/appearance-unlock-cards.ts";
import { verifyPurchaseOffers } from "../verify/purchases.ts";
import { verifySellPrices } from "../verify/sell-prices.ts";
import { verifyCraftingRelations } from "../verify/crafting.ts";
import { verifyCookingRecipes } from "../verify/cooking.ts";
import { verifyClientIconSources } from "../verify/client-icons.ts";
import { verifyCollectionFields } from "../verify/collection-fields.ts";
import { verifyProofSources } from "../verify/collection.ts";
import { verifyCropMarketRanges, verifyPlantings } from "../verify/plants.ts";
import { verifyLifeGuide } from "../verify/life-guide.ts";
import { verifyVideoManifest } from "./videos/export.ts";
import { verifyImages } from "../verify/images.ts";
import { verifyEvidence } from "../verify/evidence.ts";
import { verifyNeighborDetails } from "./source/neighbors/verify-details.ts";
import { verifyHouseUpgrades } from "../verify/house-upgrades.ts";
import { verifyNeighborImages } from "../verify/neighbor-images.ts";
import { readStarseaSceneTimes } from "./source/starsea/inputs.ts";
import { verifyStarseaMaps, verifyStarseaSources } from "../verify/starsea.ts";
import { verifyStarseaSpawns } from "../verify/starsea-spawns.ts";
import { verifyRandomPools } from "../verify/random-pools.ts";
import { verifyDiggingRules, verifyGathering } from "../verify/gathering.ts";
import { verifyHangoutGames } from "../verify/hangouts.ts";
import { verifyTreeFruit, verifyTreeInvestigation } from "../verify/trees.ts";
import { detailInvestigationSchema } from "./source/catalog/collection/details/investigation.ts";
import { readStarseaMaps } from "./external/starsea-maps.ts";
import { verifyVignettes } from "../verify/vignettes.ts";
import {
  verifyCompanionCardCoverage,
  verifyNeighborRewardEvents,
} from "../verify/neighbor-reward-events.ts";
import { verifyRewards } from "../verify/rewards.ts";
import { verifyFlowerBreeding } from "../verify/flower-breeding.ts";
import { verifyHairDyeing, verifyMissingDyeingGroups } from "../verify/hair-dyeing.ts";
import { readFertilizerBlend } from "./source/fertilizer-blend/read.ts";
import { loadClientGameplayTags } from "./source/gameplay-tags/client.ts";
import { readDyeingInputs } from "./source/hair-dyeing/inputs.ts";
import {
  verifyAcquisitionHints,
  verifyPublishedAcquisitionHints,
} from "../verify/acquisition-hints.ts";
import type { IndexedAsset } from "./types.ts";
import { profile } from "../profile.ts";
import { verifyBond } from "../verify/bond.ts";
import { readMemoEntries } from "./source/neighbors/memo-entries.ts";

export function verifyCandidate(bundle: ReturnType<typeof readCandidate>): void {
  const {
    directory,
    dataset,
    clientReadRecords: observations,
    originals,
    imageBindings,
    fieldProvenance,
  } = bundle;
  const source = path.join(directory, "source");
  const reader = new ObbReader(path.join(source, "prepared/ed.obb"));
  assert.deepEqual(
    readJson(path.join(source, "prepared/obb-table-index.json")),
    indexTables(reader),
    "Frozen table index decodes from OBB",
  );
  const textmap = readJson<{ byHash: unknown }>(path.join(source, "prepared/textmap-zh-en.json"));
  assert.deepEqual(textmap.byHash, decodeTextMap(reader).byHash, "Frozen TextMap decodes from OBB");
  const tables = new Tables(path.join(source, "prepared"));
  const index = readJson<IndexedAsset[]>(path.join(source, "prepared/asset-index.json"));
  const discovery = readVignetteDiscovery(source, index);
  verifyAreaLoads(
    dataset,
    fieldProvenance.fields,
    tables,
    readFixedConfig(source, index, "areaLoad"),
  );
  verifyPurchaseOffers(
    dataset.catalog,
    fieldProvenance.fields,
    tables,
    observations.diagnostics.purchases,
    readGlennsShopUi(source, index, tables),
  );
  verifySellPrices(dataset.catalog, fieldProvenance.fields, tables);
  verifyCropMarketRanges(dataset.catalog.items, tables, fieldProvenance.fields);
  verifyAcquisitionHints(observations.diagnostics.investigation.acquisitionHints, tables);
  verifyPublishedAcquisitionHints(dataset.catalog, fieldProvenance.fields, tables);
  verifyRandomPools(observations.randomPools, tables, dataset.catalog, discovery);
  const party = readFixedConfig(source, index, "meteorShowerParty");
  const diggingRules = readDiggingRules(tables, party);
  verifyDiggingRules(diggingRules, tables, party);
  verifyGathering(
    dataset.catalog.gathering,
    observations.randomPools,
    fieldProvenance.fields,
    tables,
    diggingRules,
  );
  verifyHangoutGames(
    dataset.catalog.hangoutGames,
    observations.randomPools,
    fieldProvenance.fields,
  );
  verifyTreeInvestigation(
    tables,
    detailInvestigationSchema.parse(observations.diagnostics.investigation.details).records,
  );
  verifyStarseaSources(
    dataset,
    observations.starsea.diagnostics,
    tables,
    readStarseaSceneTimes(source, index),
    fieldProvenance.fields,
  );
  verifyStarseaSpawns(dataset, observations.randomPools, fieldProvenance.fields);
  verifyStarseaMaps(dataset.starsea, readStarseaMaps(source), originals);
  verifyUnlinkedPatterns(dataset.construction, originals);
  verifyVignettes(
    tables,
    discovery,
    dataset.vignettes,
    observations.vignettes,
    imageBindings,
    originals,
    fieldProvenance.fields,
  );
  const unlockCardIds = verifyAppearanceUnlockCards(
    dataset.catalog,
    tables,
    fieldProvenance.fields,
    imageBindings,
    observations.imageObjects,
    observations.diagnostics.appearanceUnlockDiagnostics,
    index,
  );
  const blueprintIds = verifyHouseUpgrades(
    tables,
    observations.neighbors,
    dataset.neighbors,
    fieldProvenance.fields,
    dataset.catalog,
  );
  const dyeing = readDyeingInputs(source, index);
  const availableGroups = verifyMissingDyeingGroups(
    dyeing,
    tables,
    profile.hairDyeing.expectedMissingGroups,
  );
  const hairstyleIds = verifyCatalogSources(
    dataset,
    observations,
    tables,
    source,
    availableGroups,
    fieldProvenance.fields,
    [...unlockCardIds, ...blueprintIds],
  );
  verifyCatalogReferences(dataset.catalog, tables, fieldProvenance.fields);
  const blend = readFertilizerBlend(
    tables,
    loadClientGameplayTags(source, tables).index,
    new Set(dataset.catalog.items.filter(({ kind }) => kind !== "reference").map(({ id }) => id)),
  );
  assert.deepEqual(
    dataset.fertilizerBlend,
    blend.data,
    "Fertilizer blend data must match the frozen client",
  );
  assert.deepEqual(observations.fertilizerBlend, blend, "Fertilizer blend source fields");
  verifyHairDyeing(
    dataset,
    tables,
    dyeing,
    hairstyleIds,
    observations.hairDyeing.diagnostics,
    fieldProvenance.fields,
  );
  verifyRewards(dataset, tables, bundle.calendar);
  verifyNeighborRewardEvents(dataset, tables, fieldProvenance.fields);
  verifyCompanionCardCoverage(dataset, tables, profile.expectedNeighborCardHintDifferences);
  verifyFlowerBreeding(dataset.catalog, fieldProvenance.fields, bundle.flowerBreeding);
  verifyCollectionFields(observations.diagnostics.collection, tables);
  for (const proof of observations.detailProofs) verifyProofSources(proof, tables);
  verifyPlantings(observations.diagnostics.collection, tables, fieldProvenance.fields);
  verifyTreeFruit(dataset.catalog.items, tables, fieldProvenance.fields);
  for (const seed of observations.diagnostics.collection.seeds) {
    const item = dataset.catalog.items.find((item) => item.id === seed.id);
    assert.ok(item && item.kind === "seed");
    const growth = observations.diagnostics.collection.growths.find(
      (growth) => growth.id === seed.growthId,
    )!;
    assert.deepEqual(
      item.growth.stages,
      growth.stages.map(({ stageItemId, relatedPlantId }) => ({ stageItemId, relatedPlantId })),
      "Published planting stage relationships",
    );
    assert.equal(item.growth.kind, growth.kind, "Published growth kind");
    if (item.growth.kind === "crop" && growth.kind === "crop") {
      assert.deepEqual(
        {
          initialStageIds: item.growth.initialStageIds,
          regrowthStageIds: item.growth.regrowthStageIds,
          matureStages: item.growth.matureStages,
          witheredStageId: item.growth.witheredStageId,
          harvestCount: item.growth.harvestCount,
        },
        {
          initialStageIds: growth.initialStageIds,
          regrowthStageIds: growth.regrowthStageIds ?? [],
          matureStages: growth.matureStages,
          witheredStageId: growth.witheredStageId,
          harvestCount: growth.harvestCount,
        },
        "Independent published crop configuration",
      );
    }
  }
  verifyNeighborDetails(observations.neighbors, tables);
  verifyBond(dataset, tables, readMemoEntries(source), fieldProvenance.fields);
  verifyNeighborImages(
    observations.neighborImages,
    observations.neighbors,
    tables,
    index,
    observations.imageObjects,
  );
  verifyCookingRecipes(dataset.catalog, tables, fieldProvenance.fields);
  const cookingItems = dataset.catalog.items.filter((item) => item.kind === "cookingRecipeItem");
  const exclusions = observations.diagnostics.cookingItemExclusions;
  assert.deepEqual(
    {
      admitted: cookingItems.length,
      outside: exclusions.filter(({ reason }) => reason === "outside_dishes").length,
      missing: exclusions.filter(({ reason }) => reason === "no_recipe").length,
    },
    profile.cookingRecipeItems.expected,
  );
  assert.deepEqual(
    cookingItems.filter((item) => !item.image).map((item) => [item.id, item.dishId]),
    [],
    "Missing cooking recipe item images",
  );
  verifyClientIconSources(observations.clientIcons, dataset.catalog, tables);
  verifyCraftingRelations(dataset.catalog, tables, observations.diagnostics.crafting);
  verifyLifeGuide(tables, dataset.lifeGuide, observations.lifeGuide, bundle.videos);
  verifyVideoManifest(directory, observations.lifeGuide.videos, bundle.videos);
  verifyImages(directory, tables, observations, originals, imageBindings);
  verifyEvidence(directory, dataset, fieldProvenance, tables);
  // 可重现性与独立来源断言分开；此比较不能代替上面的来源验收。
  assert.deepEqual(
    observations,
    readClientRecords(source, dataset.context.datasetId),
    "Reproducible client read records",
  );
}
