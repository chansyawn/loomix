import assert from "node:assert/strict";
import type {
  CatalogObservation,
  ObservedItem as ObservedCatalogItem,
  ImageUse,
  SourceProof,
} from "../../model.ts";
import type { EvidenceSource } from "../../evidence/domain-schema.ts";
import { readOutfits } from "./outfits.ts";
import { purchaseItemIds } from "@loomix/schema/catalog";
import type { readPurchaseOffers } from "./purchases/read.ts";
import type { RandomPoolRecords } from "../random-pools/model.ts";
import { readGiftBoxes } from "./gift-boxes.ts";
import { readGathering } from "./gathering.ts";
import type { DiggingRule } from "./digging.ts";
import { readHangoutGames } from "./hangouts.ts";
import { catalogItemReferences, readReferences } from "./references.ts";
import { readAppearanceUnlockCards } from "./appearance-unlock-cards.ts";
import { readHouseBlueprints } from "./house-blueprints.ts";
import { readLucaFruits } from "./luca-fruits.ts";
import { readConstruction } from "./construction.ts";
import { areaLoadReader } from "./area-load.ts";
import { readFertilizerUses, readUtilityItems } from "./utility-items.ts";
import type { DyeingObservation } from "../hair-dyeing/read.ts";
import type { IndexedAsset } from "../../types.ts";
import type { NeighborImageRecords } from "../../neighbor-images/model.ts";
import { localizedSources, tableSource } from "./collection/evidence.ts";
import { readTreeFruit } from "./plants/tree-fruit.ts";
import type { CollectionMemberKind, Growth, ItemOf } from "@loomix/schema/catalog";
import { readPlantStages } from "./plants/stage-items.ts";
import { readCropMarketRanges } from "./plants/market.ts";
import type { CollectionObservations } from "../../schema.ts";
import type { ContentContext } from "./context.ts";
import { splitTags } from "./model.ts";
import type { readCraftingRecipes } from "./crafting/read.ts";
import { readInspoCards } from "./crafting/cards.ts";
import { readCookingItems } from "./cooking-items.ts";
import type { imageCollector } from "../images.ts";
import { readCatalogMetadata } from "./metadata/read.ts";
import { readSellPrices } from "./sell-prices/read.ts";
import type { NeighborOutfit } from "../neighbors/types.ts";
import { profile } from "../../../profile.ts";

type ObservedItem = CollectionObservations["items"][number];
type ObservedGrowth = CollectionObservations["growths"][number];

const memberKinds: Record<string, CollectionMemberKind> = {
  furniture: "furniture",
  clothing: "clothing",
  creatures: "creature",
  plants: "plant",
  dishes: "dish",
};

// 观察层尺寸已规范为“宽x深”，发布层只保留数值。
function furnitureSize(value: string | null): ItemOf<"furniture">["size"] {
  if (value === null) return null;
  const [width, depth] = value.split("x").map(Number);
  if (!width || !depth) throw new Error(`Invalid furniture size ${value}`);
  return { width, depth };
}

function toGrowth(growth: ObservedGrowth): Growth {
  const stages = growth.stages.map(({ stageItemId, relatedPlantId }) => ({
    stageItemId,
    relatedPlantId,
  }));
  if (growth.kind === "staged") return { kind: "staged", stages };
  return {
    kind: "crop",
    stages,
    initialStageIds: growth.initialStageIds,
    regrowthStageIds: growth.regrowthStageIds ?? [],
    matureStages: growth.matureStages,
    witheredStageId: growth.witheredStageId,
    harvestCount: growth.harvestCount,
  };
}

export function readCatalog({
  loadConfig,
  purchases,
  randomPools,
  diggingRules,
  hairDyeing,
  observations,
  context,
  crafting,
  images,
  assetIndex,
  neighborImages,
  referencedItemIds = [],
  neighborOutfits = [],
  neighborImage,
  outfitSourcesById,
}: {
  loadConfig: Parameters<typeof areaLoadReader>[1];
  purchases: ReturnType<typeof readPurchaseOffers>;
  randomPools: RandomPoolRecords;
  diggingRules: readonly DiggingRule[];
  hairDyeing: Pick<DyeingObservation, "data" | "proofs">;
  observations: CollectionObservations;
  context: ContentContext;
  crafting: ReturnType<typeof readCraftingRecipes>;
  images: ReturnType<typeof imageCollector>;
  assetIndex: readonly IndexedAsset[];
  neighborImages: NeighborImageRecords;
  referencedItemIds?: readonly number[];
  neighborOutfits?: readonly NeighborOutfit[];
  neighborImage: (reference: string, id: number) => ImageUse | null;
  outfitSourcesById: ReadonlyMap<number, EvidenceSource[]>;
}) {
  const { tables } = context;
  const proofs: SourceProof[] = [];
  const areaLoad = areaLoadReader(context, loadConfig, proofs);
  const marketRanges = readCropMarketRanges(tables, proofs);
  const treeFruit = readTreeFruit(context, proofs);
  const stageIds = new Set(
    observations.growths.flatMap((growth) => growth.stages.map((stage) => stage.stageItemId)),
  );
  const source = (rows: ReturnType<typeof localizedSources>): EvidenceSource[] =>
    rows.map(({ file, table, rowOffset, fields }) => ({
      kind: "table",
      file,
      table,
      rowOffset,
      fields,
    }));
  const proof = (
    id: number,
    fieldPath: string,
    value: unknown,
    sources: EvidenceSource[],
    reason = "configuration_missing",
    owner: SourceProof["owner"] = "item",
  ) => {
    proofs.push({
      owner,
      id,
      field: fieldPath,
      status: value === null ? "unresolved" : "confirmed",
      sources,
      ruleId: `client.catalog.${fieldPath}`,
      reasonCode: value === null ? reason : null,
    });
  };
  const assets = {
    image: (use: string | null): ImageUse | null => (use === null ? null : { use }),
  };
  const metadata = readCatalogMetadata(tables, context.gameplayTags.index);
  const tagIds = (id: number) => {
    const record = metadata.record(id);
    proofs.push(
      ...record.proofs.map(({ fieldPath, ...proof }) => ({
        owner: "item" as const,
        id,
        field: fieldPath,
        ...proof,
      })),
    );
    return record.value.tagIds;
  };
  const items: ObservedCatalogItem[] = [];
  const collections: CatalogObservation["collections"] = [];
  const details = new Map(observations.details.map((detail) => [detail.id, detail]));
  const cooking = new Map(observations.cookingRecipes.map((recipe) => [recipe.dishId, recipe]));
  const admitted = new Set([
    ...context.scope.ids,
    ...observations.seeds.map((seed) => seed.id),
    ...neighborOutfits.map((outfit) => outfit.id),
  ]);
  const tabs = new Map(
    tables.rows(profile.roots.categories).map((row) => [tables.uint(row, 3), row]),
  );
  const display = (id: number, field: number, name: string) => {
    const keys = [...new Set(splitTags(tables.string(context.ui.get(id), field)))];
    const value = keys.length
      ? keys.map((key) => {
          const label = context.vocabulary.renderDisplay(key);
          assert.ok(label, `Missing creature display ${id}/${name}/${key}`);
          return { value: key, label };
        })
      : null;
    proof(
      id,
      name,
      value,
      source(context.ui.get(id) ? [tableSource(tables, context.ui.get(id)!, [0, field])] : []),
      "display_key_missing_or_unresolved",
    );
    return value;
  };

  const toItem = (
    record: ObservedItem,
  ): ObservedCatalogItem | CatalogObservation["collections"][number] => {
    const base = {
      id: record.id,
      name: record.name,
      description: record.description,
      rarity: record.rarity,
    };
    if (record.kind === "set" || record.kind === "series")
      return {
        ...base,
        image: assets.image(record.image),
        memberKind: memberKinds[record.category]!,
        memberIds: record.memberIds,
      };
    const listed = { ...base, image: assets.image(record.image), tagIds: tagIds(record.id) };
    if (record.kind === "appearance") {
      const initialRows = context.scope.appearances.admitted
        .get(record.id)
        ?.sources.filter(({ kind }) => kind === "initial")
        .flatMap(({ rows }) => rows);
      if (initialRows?.length) proof(record.id, "initiallyAvailable", true, initialRows);
      return {
        ...listed,
        kind: "appearance",
        ...(context.scope.appearances.admitted.get(record.id)?.tag === "发型" && {
          hairstyle: true as const,
        }),
        ...(initialRows?.length && { initiallyAvailable: true as const }),
      };
    }
    const detail = details.get(record.id);
    if (!detail) throw new Error(`Missing observed detail ${record.id}`);
    const subgroupId = context.scope.subgroupIds.get(record.id);
    const tab = subgroupId && tabs.get(subgroupId);
    let omnidexTab;
    if ((record.category === "plants" || record.category === "clothing") && subgroupId && tab) {
      const label = tables.text(tab, 4);
      assert.ok(label, `Missing Omnidex tab ${subgroupId}`);
      omnidexTab = { id: subgroupId, label };
      proof(record.id, "omnidexTab", omnidexTab, source(localizedSources(tables, tab, [3, 4, 5])));
    }
    switch (record.category) {
      case "furniture":
        return {
          ...listed,
          kind: "furniture",
          areaLoad: areaLoad(record.id),
          furnitureType: record.attributes.type,
          size: furnitureSize(record.attributes.size),
        };
      case "clothing":
        return {
          ...listed,
          kind: "clothing",
          ...(omnidexTab && { omnidexTab }),
          ...(subgroupId === 511 && { toolSkin: true as const }),
        };
      case "creatures":
        return {
          ...listed,
          kind: "creature",
          scientificName: record.attributes.scientificName,
          region: display(record.id, profile.fields.ui.region, "region"),
          habitat: display(record.id, profile.fields.ui.habitat, "habitat"),
          activeSeasons: display(record.id, profile.fields.ui.seasons, "activeSeasons"),
          activeTimes: display(record.id, profile.fields.ui.times, "activeTimes"),
          activeWeather: display(record.id, profile.fields.ui.weather, "activeWeather"),
          size: detail.creatureSize,
        };
      case "plants":
        return {
          ...listed,
          kind: "plant",
          ...(marketRanges.has(record.id) && { marketPriceRange: marketRanges.get(record.id) }),
          ...(stageIds.has(record.id) && { areaLoad: areaLoad(record.id) }),
          ...(subgroupId === 302
            ? { plantType: "flower" as const }
            : subgroupId === 301
              ? { plantType: "crop" as const }
              : {}),
          ...(omnidexTab && { omnidexTab }),
          flowerColorTagIds: detail.flowerColors
            ? metadata.record(record.id).value.fields.color
            : null,
          fruitItemId: treeFruit(record.id),
        };
      case "dishes": {
        const recipe = cooking.get(record.id);
        proof(
          record.id,
          "cookingRecipe",
          recipe ?? null,
          source(
            context.recipesByProduct.get(record.id)
              ? [tableSource(tables, context.recipesByProduct.get(record.id)!, [0, 4])]
              : [],
          ),
          "no_cooking_recipe",
        );
        return {
          ...listed,
          kind: "dish",
          areaLoad: areaLoad(record.id),
          // 力气值与观察层效果文本同源，文本未确认时不单独发布数值。
          strength:
            record.attributes.effects === null ? null : tables.uint(context.ui.get(record.id), 8),
          effects: detail.dishEffects,
          cookingRecipe: recipe
            ? {
                difficultyId: recipe.difficultyId,
                cookwareId: recipe.cookwareId,
                difficulty: recipe.difficulty,
                unlockCondition: recipe.unlockCondition,
                cookware: recipe.cookware,
                tastes: recipe.tastes,
                slots: recipe.slots,
                chanceSource: recipe.chanceSource,
              }
            : null,
        };
      }
      case "miscellaneous":
        return { ...listed, kind: "material" };
    }
  };
  for (const record of observations.items) {
    const entry = toItem(record);
    if ("memberKind" in entry) collections.push(entry);
    else items.push(entry);
  }
  const growths = new Map(observations.growths.map((growth) => [growth.id, growth]));
  for (const seed of observations.seeds) {
    const growth = growths.get(seed.growthId);
    if (!growth) throw new Error(`Missing seed growth ${seed.id}`);
    items.push({
      id: seed.id,
      kind: "seed",
      areaLoad: areaLoad(seed.id),
      name: seed.name,
      description: seed.description,
      rarity: seed.rarity,
      image: assets.image(seed.image),
      tagIds: tagIds(seed.id),
      growth: toGrowth(growth),
    });
  }
  const outfits = readOutfits(context, neighborOutfits, outfitSourcesById, neighborImage);
  items.push(...outfits.items);
  proofs.push(...outfits.proofs);
  const {
    cards,
    sets,
    proofs: cardProofs,
  } = readInspoCards(context, crafting.recipes, assetIndex, images, tagIds);
  const cookingItems = readCookingItems(context, new Set(cooking.keys()), images, tagIds);
  for (const card of [...cards, ...cookingItems.items]) {
    if (admitted.has(card.id)) throw new Error(`Conflicting ${card.kind} identity ${card.id}`);
    admitted.add(card.id);
    items.push(card);
  }
  proofs.push(...cardProofs, ...cookingItems.proofs);
  const existing = new Map<number, string>(items.map((item) => [item.id, item.kind]));
  for (const group of collections) existing.set(group.id, "collection");
  const stages = readPlantStages(context, observations.growths, existing, images, tagIds, areaLoad);
  for (const stage of stages.items) admitted.add(stage.id);
  items.push(...stages.items);
  proofs.push(...stages.proofs);
  const unlockCards = readAppearanceUnlockCards(
    context,
    items.filter((item) => item.kind === "appearance"),
    assetIndex,
    images,
    tagIds,
  );
  const blueprints = readHouseBlueprints(context, neighborImages, images, tagIds);
  const building = readConstruction(context, images, tagIds);
  const fruits = readLucaFruits(context, images, tagIds);
  for (const item of [
    ...unlockCards.items,
    ...blueprints.items,
    ...building.items,
    ...fruits.items,
  ]) {
    if (admitted.has(item.id)) throw new Error(`Conflicting ${item.kind} identity ${item.id}`);
    admitted.add(item.id);
    items.push(item);
  }
  proofs.push(
    ...unlockCards.proofs,
    ...blueprints.proofs,
    ...building.itemProofs,
    ...fruits.proofs,
  );
  const gathering = readGathering(context, randomPools, diggingRules);
  const hangouts = readHangoutGames(context.randomPools, randomPools);
  const utility = readUtilityItems(
    context,
    admitted,
    hairDyeing,
    purchases.data,
    purchases.proofs,
    images,
    tagIds,
    {
      fertilizers: readFertilizerUses(context),
      giftBoxes: readGiftBoxes(
        context,
        randomPools.references,
        hangouts.acquisitions,
        purchases,
        new Set(items.map((item) => item.id)),
      ),
    },
  );
  for (const item of utility.items) admitted.add(item.id);
  items.push(...utility.items);
  proofs.push(...utility.proofs);
  const formal = new Set([...items, ...collections].map((entry) => entry.id));
  if (formal.size !== items.length + collections.length)
    throw new Error("Catalog classification conflict");
  assert.deepEqual(formal, admitted, "Exact catalog admission union");
  verifyIngredientMemberships(context, items);
  const selling = readSellPrices(tables, items);
  const references = new Set<number>([
    ...catalogItemReferences(items, gathering.groups),
    ...purchaseItemIds(purchases.data),
    ...selling.prices.map(({ currencyItemId }) => currencyItemId),
    ...referencedItemIds,
    ...context.ingredientCategoryBuild.associations.map((association) => association.itemId),
  ]);
  const referenced = readReferences(
    context,
    [...references].filter((id) => !formal.has(id)).sort((a, b) => a - b),
  );
  items.push(...referenced.items);
  proofs.push(...referenced.proofs);
  items.sort((a, b) => a.id - b.id);
  collections.sort((a, b) => a.id - b.id);
  return {
    catalog: {
      items,
      collections,
      inspoBoxes: sets,
      ...purchases.data,
      sellPrices: selling.prices,
      cookingMastery: selling.cookingMastery,
      hangoutGames: hangouts.games,
      gathering: gathering.groups,
    } satisfies CatalogObservation,
    activityProofs: [...gathering.proofs, ...hangouts.proofs],
    construction: building.construction,
    selling,
    proofs,
    crafting: crafting.audit,
    harvestableExclusions: stages.exclusions,
    cookingItemExclusions: cookingItems.exclusions,
    appearanceUnlockDiagnostics: unlockCards.diagnostics,
  };
}

function verifyIngredientMemberships(
  context: ContentContext,
  items: readonly ObservedCatalogItem[],
): void {
  const index = context.vocabulary.tagIndex;
  const root = index.findByName("食材");
  if (!root) return;
  const ingredientIds = new Set(index.subtree(root.id).map((tag) => tag.id));
  const expected = new Map<number, Set<number>>();
  for (const association of context.ingredientCategoryBuild.associations) {
    if (!association.listed) continue;
    const memberships = expected.get(association.itemId) ?? new Set<number>();
    memberships.add(association.categoryId);
    expected.set(association.itemId, memberships);
  }
  for (const item of items) {
    if (item.kind === "reference") continue;
    const actual = new Set<number>();
    for (const tagId of item.tagIds)
      for (const ancestor of index.ancestors(tagId))
        if (ingredientIds.has(ancestor.id)) actual.add(ancestor.id);
    assert.deepEqual(
      actual,
      expected.get(item.id) ?? new Set<number>(),
      `Ingredient tag membership mismatch for ${item.id}`,
    );
  }
}
