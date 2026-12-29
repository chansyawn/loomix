import { createOmnidexIndex } from "./omnidex";
import { createOmnidexDetailData } from "../entry-detail/data";
import { createOmnidexIndexes } from "./indexes";
import { createOmnidexProjections } from "./projections";
import type { WebsiteTagIndex } from "./website-tags";
import { emptyConceptIcons } from "@loomix/schema/assets";
import { deriveWebsiteViews } from "../../../../scripts/resource-views/derive";
import { encodeViewFiles } from "../../../../scripts/resource-views/files";
import { DATASET_FORMAT_VERSION } from "@loomix/schema/common";
import type { GameplayTags } from "@loomix/schema/gameplay-tags";
import type { Neighbors } from "@loomix/schema/neighbors";
import type { Starsea } from "@loomix/schema/starsea";
import {
  CatalogSchema,
  CollectionMemberKindSchema,
  type Catalog,
  type Collection,
  type CollectionMemberKind,
  type Item,
} from "@loomix/schema/catalog";
import { ImageRefSchema, type ImageIndex, type ImageRef } from "@loomix/schema/assets";
import { emptyDataset } from "@loomix/schema/dataset";
import { emptyHairDyeing, type HairDyeing } from "@loomix/schema/hair-dyeing";
import { buildSearchIndex, searchIndexFile } from "@loomix/schema/website-resources";
import { referencedImages } from "@loomix/schema/dataset/images";
import type { OmnidexEntrySummary } from "./entry.ts";
import type { OmnidexProjections } from "./projections.ts";

export const fixtureContext = {
  formatVersion: DATASET_FORMAT_VERSION,
  datasetId: "a".repeat(64),
  locale: "zh-CN",
} as const;
export const fixtureSource = {
  gameVersion: "1.0.0",
  dataRevision: 1729823,
  resourceRevision: 1698995,
  manifestId: "6985709",
};

export function catalogBase(record: OmnidexEntrySummary) {
  return {
    id: record.id,
    name: record.name,
    image: record.image === null ? null : { assetId: record.image, variant: "icon" as const },
    description: record.description,
    rarity: record.rarity,
  };
}
export type FixtureIngredientCategory = {
  id: number;
  name: string;
  tagName: string;
  parentId: number | null;
  itemIds: number[];
};

// 从网站视图形态反向构造物品目录，文本属性按需转为标签。
export function catalogFixture(
  view: Partial<OmnidexProjections> & {
    ingredientCategories?: readonly FixtureIngredientCategory[];
  } = {},
  extraItems: object[] = [],
) {
  const catalog: Catalog = {
    items: [],
    collections: [],
    inspoBoxes: [],
    rewardDisplays: [],
    categoryRewards: [],
    hangoutGames: [],
    gathering: [],
    shops: [],
    purchaseOffers: [],
    sellPrices: [],
    cookingMastery: [],
  };
  const gameplayTags = tagsFixture();
  for (const category of view.ingredientCategories ?? [])
    gameplayTags.tags.push({
      id: category.id,
      internalName: category.tagName,
      displayName: category.name,
      parentId: category.parentId,
    });
  const add = (...items: object[]) => addFixtureRecords(catalog, gameplayTags, ...items);
  add(...extraItems);
  const group = (
    record: OmnidexEntrySummary,
    memberKind: CollectionMemberKind,
    memberIds: number[] | null,
    flowerBreeding: Collection["flowerBreeding"] = null,
  ) =>
    catalog.collections.push({
      ...catalogBase(record),
      memberKind,
      memberIds,
      completionRewards: [],
      flowerBreeding,
      ...(memberKind === "furniture" || memberKind === "clothing"
        ? { acquisitionHints: null }
        : {}),
    });
  for (const record of view.furniture?.items ?? []) {
    add({
      ...catalogBase(record),
      kind: "furniture",
      areaLoad: record.areaLoad,
      furnitureType: record.furnitureType,
      size: record.size,
      colors: record.colors,
      materialTags: record.materialTags,
    });
    for (const card of record.inspoCards) {
      const background = card.face.background;
      add({
        kind: "inspoCard",
        id: card.id,
        name: card.name,
        description: card.description,
        acquisitionHints: card.acquisitionHints,
        image: card.face.foreground ? { assetId: card.face.foreground, variant: "icon" } : null,
        front: {
          background: background && { assetId: background.file, variant: "card-background" },
        },
        inspoBoxId: null,
        craftingRecipe: { productItemId: record.id, craftingMaterials: card.craftingMaterials },
      });
    }
  }
  for (const record of view.furniture?.sets ?? []) group(record, "furniture", record.componentIds);
  for (const record of view.creatures?.items ?? []) {
    add({
      ...catalogBase(record),
      kind: "creature",

      region: record.region,
      habitat: record.habitat,
      activeSeasons: record.activeSeasons,
      activeTimes: record.activeTimes,
      activeWeather: record.activeWeather,
      scientificName: record.scientificName,
      size: record.size,
    });
  }
  for (const record of view.creatures?.series ?? []) group(record, "creature", record.creatureIds);
  for (const record of view.plants?.items ?? [])
    add({
      ...catalogBase(record),
      kind: "plant",
      areaLoad: record.areaLoad,
      plantType: record.plantType,

      origins: record.originGalaxy,
      flowerColors: record.flowerColors,
      ...(record.group && {
        omnidexTab: { id: Number(record.group.value), label: record.group.label },
      }),
      fruitItemId: record.fruitItemId,
    });
  for (const record of view.plants?.seeds ?? []) {
    for (const stage of record.growth.stages)
      if (!catalog.items.some((item) => item.id === stage.stageItemId))
        add({
          ...catalogBase({ ...stage, id: stage.stageItemId, description: null, rarity: null }),
          kind: "growthStage",
          areaLoad: record.areaLoad,
        });
    add({
      ...catalogBase(record),
      kind: "seed",
      areaLoad: record.areaLoad,
      growth: {
        ...record.growth,
        stages: record.growth.stages.map(({ stageItemId, relatedPlantId }) => ({
          stageItemId,
          relatedPlantId,
        })),
      },
    });
  }
  for (const record of view.plants?.series ?? [])
    group(record, "plant", record.plantIds, record.flowerBreeding);
  for (const record of view.dishes?.items ?? []) {
    add({
      ...catalogBase(record),
      kind: "dish",
      origins: record.galaxyFlavor,
      strength: record.strength,
      effects: record.effects?.map(({ icon: _icon, ...effect }) => effect) ?? null,
      cookingRecipe:
        record.unlockCondition === undefined
          ? null
          : {
              difficultyId: record.difficulty ? Number(record.difficulty.value) : null,
              cookwareId: record.cookware ? Number(record.cookware.value) : null,
              difficulty: record.difficulty?.label ?? null,
              unlockCondition: record.unlockCondition,
              cookware: record.cookware?.label ?? null,
              tastes: record.tastes,
              slots: record.slots,
              chanceSource: record.chanceSource,
            },
    });
    for (const card of record.recipeItems) {
      const { background, foreground } = card.face;
      if (!background) throw new Error(`Missing fixture recipe background ${card.id}`);
      add({
        id: card.id,
        name: card.name,
        description: card.description,
        kind: "cookingRecipeItem",
        dishId: record.id,
        front: { background: { assetId: background.file, variant: "card-background" } },
        image: foreground && { assetId: foreground, variant: "icon" },
        acquisitionHints: card.acquisitionHints,
      });
    }
  }
  for (const record of view.dishes?.series ?? []) group(record, "dish", record.dishIds);
  for (const record of [...(view.clothing?.items ?? []), ...(view.clothing?.toolSkins ?? [])])
    add({
      ...catalogBase(record),
      kind: "clothing",
      ...("acquisitionHints" in record && { toolSkin: true }),
      colors: record.colors,
      materialTags: record.materialTags,
      styles: record.styles,
      acquisitionHints: "acquisitionHints" in record ? record.acquisitionHints : null,
    });
  for (const record of view.clothing?.outfits ?? []) group(record, "clothing", record.componentIds);
  for (const record of view.clothing?.appearances ?? [])
    add({
      ...catalogBase(record),
      kind: "appearance",
      ...(record.classificationTags.some(({ label }) => label === "发型") && { hairstyle: true }),
    });
  for (const record of view.miscellaneous ?? [])
    add({
      ...catalogBase(record),
      kind: "material",
    });
  for (const category of view.ingredientCategories ?? [])
    for (const itemId of category.itemIds) {
      const item = catalog.items.find((entry) => entry.id === itemId);
      if (item && item.kind !== "reference" && !item.tagIds.includes(category.id))
        item.tagIds.push(category.id);
    }
  return { catalog: CatalogSchema.parse(catalog), gameplayTags };
}
export function imageIndexFixture(catalog: Catalog, hairDyeing = emptyHairDyeing()): ImageIndex {
  const dataset = emptyDataset(fixtureContext, fixtureSource);
  dataset.catalog = catalog;
  dataset.hairDyeing = hairDyeing;
  return {
    conceptIcons: emptyConceptIcons(),
    images: referencedImages(dataset).map((image: ImageRef) => ({
      ...image,
      file: image.assetId,
      sha256: image.assetId.match(/[a-f0-9]{64}/)?.[0] ?? "a".repeat(64),
      bytes: 1,
      width: 256,
      height: 256,
    })),
  };
}
export function fixtureRequest({
  catalog,
  gameplayTags,
  hairDyeing = emptyHairDyeing(),
  neighbors = { commonUnlocks: [], rewardEvents: [], neighbors: [] },
  starsea = { regions: [], islets: [], iconStyles: [], flowerSpawns: [] },
  imageIndex = imageIndexFixture(catalog, hairDyeing),
}: {
  catalog: Catalog;
  gameplayTags: GameplayTags;
  hairDyeing?: HairDyeing;
  neighbors?: Neighbors;
  starsea?: Starsea;
  imageIndex?: ImageIndex;
}): typeof fetch {
  const dataset = {
    ...emptyDataset(fixtureContext, fixtureSource),
    catalog,
    gameplayTags,
    neighbors,
    starsea,
    hairDyeing,
  };
  const searchIndex = buildSearchIndex(dataset);
  const responses = new Map([
    [searchIndexFile(fixtureContext.locale), JSON.stringify(searchIndex)],
  ]);
  let prepared = false;
  return async (input) => {
    const url = input instanceof Request ? input.url : input.toString();
    if (!prepared && !url.endsWith("/search-index.json")) {
      const views = deriveWebsiteViews({ dataset, imageIndex, searchIndex, videoInventory: [] });
      for (const [file, text] of encodeViewFiles(dataset, imageIndex, fixtureContext.locale, views))
        responses.set(file, text);
      prepared = true;
    }
    const entry = [...responses].find(([key]) => url.endsWith(key));
    return new Response(entry?.[1] ?? "missing", { status: entry ? 200 : 404 });
  };
}

export function tagsFixture(): GameplayTags {
  return { tags: [] };
}

const tagFacets = [
  ["colors", "颜色"],
  ["materialTags", "材质"],
  ["styles", "艺术风格"],
  ["origins", "产区分类"],
] as const;

function facetTag(
  gameplayTags: GameplayTags,
  rootName: string,
  input: string | { value: string; label: string },
): number {
  const label = typeof input === "string" ? input : input.label;
  const fixedId = typeof input === "string" ? undefined : Number(input.value);
  const nextId = () => Math.max(0, ...gameplayTags.tags.map((tag) => tag.id)) + 1;
  let root = gameplayTags.tags.find((tag) => tag.internalName === rootName);
  if (!root) {
    root = { id: nextId(), internalName: rootName, displayName: rootName, parentId: null };
    gameplayTags.tags.push(root);
  }
  let tag = gameplayTags.tags.find((tag) => tag.internalName === label && tag.parentId === root.id);
  if (!tag) {
    tag = { id: fixedId ?? nextId(), internalName: label, displayName: label, parentId: root.id };
    gameplayTags.tags.push(tag);
  }
  return tag.id;
}

// 默认补齐各种类的可空字段，并把颜色等文本属性映射为对应标签树。
const kindDefaults: Record<string, Record<string, unknown>> = {
  furniture: { furnitureType: null, size: null, areaLoad: null },
  inspoCard: { front: { background: null }, inspoBoxId: null },
  clothing: {},
  appearance: {},
  creature: {
    scientificName: null,
    region: null,
    habitat: null,
    activeSeasons: null,
    activeTimes: null,
    activeWeather: null,
    size: null,
  },
  plant: { flowerColorTagIds: null, fruitItemId: null },
  dish: { strength: null, effects: null, cookingRecipe: null, areaLoad: null },
  material: {},
  seed: { areaLoad: null },
  cropPlant: { areaLoad: null },
  flowerPlant: { areaLoad: null },
  growthStage: { areaLoad: null },
  neighborOutfit: {
    slotId: 5,
    slotName: null,
    neighborId: null,
    playerItemId: null,
    bodyTypes: ["medium"],
  },
};

export function addFixtureRecords(
  catalog: Catalog,
  gameplayTags: GameplayTags,
  ...items: object[]
) {
  for (const input of items) {
    const raw: Record<string, unknown> = { ...input };
    const category = raw.category;
    delete raw.category;
    if (raw.kind === "plant" && category === "花") raw.plantType = "flower";
    if (raw.kind === "plant" && category === "作物") raw.plantType = "crop";
    if (raw.kind === "appearance" && category === "发型") raw.hairstyle = true;
    if (raw.kind === "clothing" && category === "工具") raw.toolSkin = true;
    if (raw.kind === "neighborOutfit" && typeof category === "string") raw.slotName = category;
    if (raw.kind === "furniture" && typeof raw.furnitureCategory === "string")
      raw.furnitureType = { id: Number(raw.id), label: raw.furnitureCategory };
    delete raw.furnitureCategory;
    if (raw.kind === "reference") {
      catalog.items.push({
        kind: "reference",
        id: Number(raw.id),
        name: String(raw.name),
        description: typeof raw.description === "string" ? raw.description : null,
        image: ImageRefSchema.nullable().parse(raw.image ?? null),
      });
      continue;
    }
    if ("memberKind" in raw) {
      catalog.collections.push({
        description: null,
        image: null,
        rarity: null,
        memberIds: null,
        flowerBreeding: null,
        completionRewards: [],
        ...(raw.memberKind === "furniture" || raw.memberKind === "clothing"
          ? { acquisitionHints: null }
          : {}),
        ...raw,
        id: Number(raw.id),
        name: String(raw.name),
        memberKind: CollectionMemberKindSchema.parse(raw.memberKind),
      });
      continue;
    }
    const tagIds = new Set(Array.isArray(raw.tagIds) ? (raw.tagIds as number[]) : []);
    if (Array.isArray(raw.flowerColors)) {
      raw.flowerColorTagIds = raw.flowerColors.map((label) =>
        facetTag(gameplayTags, "颜色", label),
      );
      for (const id of raw.flowerColorTagIds as number[]) tagIds.add(id);
    }
    delete raw.flowerColors;
    for (const [key, rootName] of tagFacets) {
      const value = raw[key];
      delete raw[key];
      const labels = Array.isArray(value) ? value : typeof value === "string" ? [value] : [];
      for (const label of labels) tagIds.add(facetTag(gameplayTags, rootName, label));
    }
    catalog.items.push({
      description: null,
      image: null,
      rarity: null,
      acquisitionHints: null,
      ...kindDefaults[String(raw.kind)],
      ...raw,
      tagIds: [...tagIds],
    } as Item);
  }
}

export function projectFixtureOmnidex(
  catalog: Catalog,
  imageIndex: ImageIndex,
  tagIndex: WebsiteTagIndex,
) {
  return createOmnidexProjections(createOmnidexIndexes(catalog, imageIndex, tagIndex));
}

export function omnidexDetailFixture(...options: Parameters<typeof createOmnidexIndex>) {
  return createOmnidexDetailData(createOmnidexIndex(...options), emptyHairDyeing());
}
