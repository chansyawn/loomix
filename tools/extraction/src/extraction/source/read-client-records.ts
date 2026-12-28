import path from "node:path";
import { readClientIcons } from "../client-icons/read.ts";
import { readNeighborImages } from "../neighbor-images/read.ts";
import { clientIconResolver } from "../client-icons/resolve.ts";
import { createContentContext } from "./catalog/context.ts";
import { readContent } from "./catalog/content.ts";
import { extendCollection } from "./catalog/collection/observe.ts";
import { detailInvestigation } from "./catalog/collection/details/investigation.ts";
import { readAcquisitionHints } from "./catalog/acquisition-hints.ts";
import { extractNeighborBundle } from "./neighbors/extract.ts";
import { neighborReferencedItemIds } from "./neighbors/references.ts";
import { readMemoEntries } from "./neighbors/memo-entries.ts";
import { collectNeighborOutfitImage } from "./neighbors/outfit-image.ts";
import {
  selectAdditionalNeighborImages,
  parseAdditionalNeighborImageSelections,
} from "./neighbors/additional-images.ts";
import { readJson } from "../../workflow/json.ts";
import { catalogSource, profile } from "../../profile.ts";
import type { IndexedAsset } from "../types.ts";
import type { EvidenceSource } from "../evidence/domain-schema.ts";
import type { ClientReadRecords } from "../model.ts";
import { imageCollector } from "./images.ts";
import { readCatalog } from "./catalog/read.ts";
import { readDiggingRules } from "./catalog/digging.ts";
import { readFixedConfig } from "./decode/config-assets.ts";
import { readPurchaseOffers } from "./catalog/purchases/read.ts";
import { readGlennsShopUi } from "./catalog/purchases/glenns-ui.ts";
import { readCraftingRecipes } from "./catalog/crafting/read.ts";
import { isPlaceholderIcon } from "./catalog/card-display.ts";
import { DATASET_FORMAT_VERSION } from "@loomix/schema/common";
import { readSeasonRewards } from "./seasons/read.ts";
import { readSeasonCalendar } from "../external/season-calendar.ts";
import { readStarseaSceneTimes } from "./starsea/inputs.ts";
import { readStarsea, starseaItemIds } from "./starsea/read.ts";
import { readRandomPoolRecords } from "./random-pools/read.ts";
import { readStarseaMaps } from "../external/starsea-maps.ts";
import { readVignetteDiscovery } from "./vignettes/inputs.ts";
import { readLifeGuide } from "./life-guide/read.ts";
import { readIntroductions } from "./life-guide/introductions.ts";
import { readVignettes } from "./vignettes/read.ts";
import { readFertilizerBlend } from "./fertilizer-blend/read.ts";
import { dyeMaterialIds, readHairDyeing } from "./hair-dyeing/read.ts";
export interface FrozenPackage {
  source: string;
  sha256: string;
}

export function readClientRecords(source: string, datasetId: string): ClientReadRecords {
  const context = createContentContext(source);
  const index = readJson<IndexedAsset[]>(path.join(source, "prepared/asset-index.json"));
  const packages = readJson<FrozenPackage[]>(path.join(source, "packages.json"));
  const images = imageCollector(
    index,
    new Map(packages.map((entry) => [entry.source, entry.sha256])),
  );
  const displaySources = (id: number): EvidenceSource[] => {
    const row = context.tables.rows(profile.roots.ui).find((row) => context.tables.id(row) === id);
    return row
      ? [
          {
            kind: "table",
            file: "prepared/ed.obb",
            table: profile.roots.ui,
            rowOffset: row.rowOffset,
            fields: [0, 4, 5],
          },
        ]
      : [{ kind: "tableScan", file: "prepared/ed.obb", table: profile.roots.ui }];
  };
  const iconReferences = (id: number) =>
    [5, 4].flatMap((field) => {
      const value = context.tables.string(
        context.tables.rows(profile.roots.ui).find((row) => context.tables.id(row) === id),
        field,
      );
      return value ? [value] : [];
    });
  const content = readContent(context);
  const crafting = readCraftingRecipes(
    context,
    new Set(
      content.content.items
        .filter((record) => record.category === "furniture" && record.kind === "item")
        .map((record) => record.id),
    ),
  );
  const craftingProductIds = new Set(crafting.recipes.map(({ productItemId }) => productItemId));
  for (const record of content.content.items) {
    const references = record.kind === "series" ? [] : iconReferences(record.id);
    const dishPlaceholder =
      record.category === "dishes" && references.length > 0 && references.every(isPlaceholderIcon);
    const usable = (reference: string) =>
      !craftingProductIds.has(record.id) || !isPlaceholderIcon(reference);
    record.image = images.need(
      {
        kind: record.kind === "set" || record.kind === "series" ? "collection" : "item",
        id: record.id,
        field: "image",
      },
      content.candidateImages.filter(
        (image) => !dishPlaceholder && image.id === record.id && usable(image.reference),
      ),
      record.category === "furniture" && record.kind === "set" ? "banner" : "icon",
      displaySources(record.id),
      record.kind === "series"
        ? "series_picture_purpose_unconfirmed"
        : dishPlaceholder
          ? "dish_placeholder_icon"
          : "image_not_configured_or_matched",
      false,
      references.filter(usable),
    );
  }
  const collection = extendCollection(content.content, context);
  for (const seed of collection.catalog.seeds)
    seed.image = images.need(
      { kind: "seed", id: seed.id, field: "image" },
      collection.seedImages.filter((image) => image.id === seed.id),
      "icon",
      displaySources(seed.id),
      "seed_image_not_configured_or_matched",
      false,
      iconReferences(seed.id),
    );
  const purchases = readPurchaseOffers(
    context.tables,
    readGlennsShopUi(source, index, context.tables),
  );
  const neighbors = extractNeighborBundle({
    memoEntries: readMemoEntries(source),
    tables: context.tables,
    source: { ...catalogSource, manifestId: profile.manifestId },
    tagIndex: context.gameplayTags.index,
    outfitAdmission: {
      wardrobeItemIds: new Set(
        purchases.data.purchaseOffers
          .filter(({ shopId }) => shopId === "neighborWardrobe")
          .map(({ deliveredItemId }) => deliveredItemId),
      ),
      playerClothingIds: new Set(
        [...context.scope.groups]
          .filter(([, group]) => group === "clothing.item")
          .map(([id]) => id),
      ),
    },
  });
  const neighborSources = (id: number): EvidenceSource[] =>
    neighbors.audit.records
      .filter(
        (entry) => entry.collection === "neighbors" && Number(entry.key) === id && !entry.fieldPath,
      )
      .map((entry) => entry.source);
  for (const star of neighbors.database.stars)
    star.illustrationPath = images.configured(
      { kind: "neighbor", id: star.npcId, field: `stars.${star.key}.image` },
      star.illustrationPath,
      "illustration",
      neighborSources(star.npcId),
    );
  for (const neighbor of neighbors.database.neighbors)
    for (const stage of neighbor.house?.stages ?? [])
      stage.image = images.configured(
        { kind: "neighbor", id: neighbor.id, field: `house.stages.${stage.id}.image` },
        stage.image,
        "illustration",
        neighborSources(neighbor.id),
      );
  for (const story of neighbors.database.stories)
    for (const [index, paragraph] of story.paragraphs.entries())
      paragraph.illustrationPath = images.configured(
        {
          kind: "neighbor",
          id: story.npcId,
          field: `stories.${story.chapter}.paragraphs.${index}.image`,
        },
        paragraph.illustrationPath,
        "illustration",
        neighborSources(story.npcId),
      );
  const outfitImages = new Map(
    neighbors.outfits.map(({ id }) => [
      id,
      collectNeighborOutfitImage(images, id, iconReferences(id), displaySources(id)),
    ]),
  );
  const additionalImages = selectAdditionalNeighborImages(
    index.filter((a) => a.Type === "Texture2D"),
    index.filter((a) => a.Type === "Sprite"),
    parseAdditionalNeighborImageSelections(readJson(path.join(source, "additional-images.json"))),
  ).map((image) => ({
    category: image.category,
    neighborId: image.npcId,
    use: images.need(
      { kind: "neighbor", id: image.npcId, field: `images.${image.category}` },
      [image],
      "illustration",
      [{ kind: "asset", file: image.source, pathId: image.pathId }],
      "additional_neighbor_image_missing",
      true,
    ),
  }));
  const starsea = readStarsea(
    context.tables,
    new Set(neighbors.database.neighbors.map((neighbor) => neighbor.id)),
    images,
    readStarseaMaps(source),
    readStarseaSceneTimes(source, index),
  );
  const hairDyeing = readHairDyeing(
    source,
    context.tables,
    index,
    images,
    new Set(
      collection.catalog.items
        .filter(
          (record) =>
            record.kind === "appearance" &&
            context.scope.appearances.admitted.get(record.id)?.tag === "发型",
        )
        .map(({ id }) => id),
    ),
    new Set(
      collection.catalog.items
        .filter(
          (record) =>
            record.kind === "item" &&
            record.category === "plants" &&
            context.scope.subgroupIds.get(record.id) === 302,
        )
        .map(({ id }) => id),
    ),
  );
  const discovery = readVignetteDiscovery(source, index);
  const randomPools = readRandomPoolRecords(
    context,
    new Set(
      collection.catalog.items
        .filter((record) => record.kind === "item" && record.category === "plants")
        .map(({ id }) => id),
    ),
    discovery,
  );
  const neighborImages = readNeighborImages(
    context.tables,
    neighbors.database.neighbors,
    index,
    images.locate,
  );
  const catalog = readCatalog({
    assetIndex: index,
    diggingRules: readDiggingRules(
      context.tables,
      readFixedConfig(source, index, "meteorShowerParty"),
    ),
    purchases,
    randomPools,
    hairDyeing,
    observations: collection.catalog,
    context,
    crafting,
    images,
    neighborImages,
    referencedItemIds: [
      ...neighborReferencedItemIds(neighbors.database),
      ...starseaItemIds(starsea.data.islets),
      ...dyeMaterialIds(hairDyeing.data),
    ],
    neighborOutfits: neighbors.outfits,
    outfitSourcesById: neighbors.outfitSources,
    neighborImage: (reference, id) => {
      const use = outfitImages.get(id);
      if (!use) throw new Error(`Missing outfit image use ${reference}`);
      return { use };
    },
  });
  const fertilizerBlend = readFertilizerBlend(
    context.tables,
    context.gameplayTags.index,
    new Set(catalog.catalog.items.filter(({ kind }) => kind !== "reference").map(({ id }) => id)),
  );
  const seedKinds = collection.catalog.seeds.map((seed) => ({
    owner: "item" as const,
    id: seed.id,
    field: "kind",
    status: "confirmed" as const,
    sources: collection.plants.evidence
      .filter((proof) => proof.id === seed.id && proof.field === "growthId")
      .flatMap((proof) =>
        proof.sources.map(({ file, table, rowOffset, fields }) => ({
          kind: "table" as const,
          file,
          table,
          rowOffset,
          fields,
        })),
      ),
    ruleId: "client.catalog.deterministic_seed",
    reasonCode: null,
  }));
  const { selling } = catalog;
  const tagProofs = context.gameplayTags.tags.map((tag) => ({
    owner: "tag" as const,
    id: tag.id,
    field: "$",
    status: "confirmed" as const,
    sources: context.gameplayTags.sources(tag.id),
    ruleId: `client.gameplayTags.${context.gameplayTags.names.get(tag.id)!.source}`,
    reasonCode: null,
  }));
  return {
    randomPools,
    clientIcons: readClientIcons(
      context.tables,
      context.recipesByProduct,
      clientIconResolver(index, images.locate),
    ),
    neighborImages,
    hairDyeing,
    fertilizerBlend,
    lifeGuide: readLifeGuide(context.tables, images),
    introductions: readIntroductions(
      context.tables,
      readFixedConfig(source, index, "introductions"),
    ),
    vignettes: readVignettes(context.tables, context.gameplayTags.index, discovery, images),
    context: { formatVersion: DATASET_FORMAT_VERSION, datasetId, locale: "zh-CN" },
    source: { ...catalogSource, manifestId: profile.manifestId },
    gameplayTags: { tags: context.gameplayTags.tags.map(({ enumName: _enumName, ...tag }) => tag) },
    catalog: catalog.catalog,
    rewards: readSeasonRewards(context.tables, catalog.catalog, images, readSeasonCalendar(source)),
    construction: catalog.construction,
    purchaseProofs: purchases.proofs,
    sellProofs: selling.proofs,
    activityProofs: catalog.activityProofs,
    ingredientItemIds: [
      ...new Set(context.ingredientCategoryBuild.associations.map((entry) => entry.itemId)),
    ].sort((a, b) => a - b),
    neighbors: neighbors.database,
    starsea,
    additionalImages,
    imageNeeds: images.needs,
    imageObjects: images.objects,
    proofs: [...catalog.proofs, ...content.cookingEvidence, ...seedKinds, ...tagProofs],
    recordProofs: content.proofs.filter((proof) => proof.field !== "image"),
    detailProofs: collection.evidence,
    plantProofs: collection.plants.evidence,
    neighborProofs: neighbors.audit.records,
    diagnostics: {
      purchases: purchases.diagnostics,
      selling: selling.diagnostics,
      collection: collection.catalog,
      admissions: context.scope.admissionEvidence,
      exclusions: [...collection.plants.exclusions, ...catalog.harvestableExclusions],
      investigation: {
        appearances: context.scope.appearances.investigation,
        plants: collection.plants.investigation,
        details: detailInvestigation(context),
        acquisitionHints: readAcquisitionHints(context.tables),
      },
      outsideMembers: context.scope.outsideMembers,
      cooking: content.cookingAudit,
      crafting: catalog.crafting,
      cookingItemExclusions: catalog.cookingItemExclusions,
      appearanceUnlockDiagnostics: catalog.appearanceUnlockDiagnostics,
      neighbors: neighbors.audit,
    },
  };
}
