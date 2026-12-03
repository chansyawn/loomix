import { createCatalogIndex } from "@loomix/schema/website-views/omnidex/data/catalog";
import { createCatalogDetailData } from "@loomix/schema/website-views/omnidex/entry-detail/data";
import { createOmnidexIndexes } from "@loomix/schema/website-views/omnidex/data/indexes";
import { createOmnidexProjections } from "@loomix/schema/website-views/omnidex/data/projections";
import type { GameplayTagIndex } from "@loomix/schema/gameplay-tags";
import { emptyConceptIcons } from "@loomix/schema/assets";
import { FORMAT_VERSION } from "@loomix/schema/common";
import type { GameplayTags } from "@loomix/schema/gameplay-tags";
import type { Neighbors } from "@loomix/schema/neighbors";
import type { Starsea } from "@loomix/schema/starsea";
import {
  CatalogSchema,
  type Catalog,
  type Collection,
  type CollectionMemberKind,
  type Item,
} from "@loomix/schema/catalog";
import { ImageRefSchema, type ImageIndex, type ImageRef } from "@loomix/schema/assets";
import { emptyDataset } from "@loomix/schema/dataset";
import { emptyHairDyeing, type HairDyeing } from "@loomix/schema/hair-dyeing";
import type { Vignettes } from "@loomix/schema/vignettes";
import { pagePath } from "@loomix/schema/website-resources";
import { projectPages } from "../../../../../../tools/extraction/src/resource-package/projections/pages.ts";
import { loadCatalogEntry } from "../entry-detail/entry-request";
import type { CatalogEntryDetail } from "@loomix/schema/website-views/omnidex/entry-detail/catalog-entry-detail";
import { referencedImages } from "@loomix/schema/dataset/images";
import type { CatalogEntrySummary } from "@loomix/schema/website-views/omnidex/data/entry";
import type { OmnidexProjections } from "@loomix/schema/website-views/omnidex/data/projections";

export const fixtureContext = {
  formatVersion: FORMAT_VERSION,
  datasetId: "a".repeat(64),
  locale: "zh-CN",
} as const;
export const fixtureSource = {
  gameVersion: "1.0.0",
  dataRevision: 1729823,
  resourceRevision: 1698995,
  manifestId: "6985709",
};

export function catalogBase(record: CatalogEntrySummary) {
  return {
    id: record.id,
    name: record.name,
    image: record.image === null ? null : { assetId: record.image, variant: "icon" as const },
    description: record.description,
    quality: record.quality,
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
    shops: [],
    purchaseOffers: [],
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
    record: CatalogEntrySummary,
    memberKind: CollectionMemberKind,
    memberIds: number[] | null,
    flowerHybridization: Collection["flowerHybridization"] = null,
  ) =>
    catalog.collections.push({
      ...catalogBase(record),
      memberKind,
      memberIds,
      flowerHybridization,
      ...(memberKind === "furniture" || memberKind === "dressUp" ? { acquisitionHints: null } : {}),
    });
  for (const record of view.furniture?.items ?? []) {
    const [width, depth] = record.size?.split("x").map(Number) ?? [];
    add({
      ...catalogBase(record),
      kind: "furniture",
      category: record.category,
      furnitureCategory: record.furnitureCategory,
      size: width && depth ? { width, depth } : null,
      colors: record.colors,
      materials: record.materials,
    });
    for (const card of record.inspoCards) {
      const background = card.face.background;
      if (!background) throw new Error(`Missing fixture card background ${card.id}`);
      add({
        kind: "inspoCard",
        id: card.id,
        name: card.name,
        quality: card.face.quality,
        image: card.face.foreground ? { assetId: card.face.foreground, variant: "icon" } : null,
        front: { background: { assetId: background.file, variant: "card-background" } },
        inspoBoxId: null,
        recipe: { productId: record.id, materials: card.materials },
      });
    }
  }
  for (const record of view.furniture?.sets ?? []) group(record, "furniture", record.componentIds);
  for (const record of view.creatures?.items ?? []) {
    const range = /^(\d+(?:\.\d+)?)–(\d+(?:\.\d+)?)(.+)$/.exec(record.sizeRange ?? "");
    add({
      ...catalogBase(record),
      kind: "creature",
      category: record.category,
      region: record.region,
      habitat: record.habitat,
      activeSeasons: record.activeSeasons,
      activeTimes: record.activeTimes,
      activeWeather: record.activeWeather,
      scientificName: record.scientificName,
      size: range ? { min: Number(range[1]), max: Number(range[2]), unit: range[3] } : null,
    });
  }
  for (const record of view.creatures?.series ?? []) group(record, "creature", record.creatureIds);
  for (const record of view.plants?.items ?? [])
    add({
      ...catalogBase(record),
      kind: "plant",
      category: record.category,
      origins: record.originGalaxy,
      flowerColors: record.flowerColors,
      drops: record.treeDrops,
    });
  for (const record of view.plants?.seeds ?? []) {
    for (const stage of record.growth.stages)
      if (!catalog.items.some((item) => item.id === stage.id))
        add({
          ...catalogBase({ ...stage, description: null, quality: null }),
          kind: "growthStage",
        });
    add({
      ...catalogBase(record),
      kind: "seed",
      growth: {
        ...record.growth,
        stages: record.growth.stages.map(({ id, plantId }) => ({ id, plantId })),
      },
    });
  }
  for (const record of view.plants?.series ?? [])
    group(record, "plant", record.plantIds, record.flowerHybridization);
  for (const record of view.dishes?.items ?? []) {
    add({
      ...catalogBase(record),
      kind: "dish",
      origins: record.galaxyFlavor,
      strength: record.strength,
      effects: record.effects?.map(({ icon: _icon, ...effect }) => effect) ?? null,
      cooking:
        record.unlockCondition === undefined
          ? null
          : {
              difficultyId: null,
              cookwareId: null,
              difficulty: record.difficulty,
              unlockCondition: record.unlockCondition,
              cookware: record.cookware,
              tastes: record.tastes,
              slots: record.slots,
              chanceSource: record.chanceSource,
            },
    });
    for (const card of record.recipeItems) {
      if (!card.cardBackground) throw new Error(`Missing fixture recipe background ${card.id}`);
      add({
        id: card.id,
        name: card.name,
        kind: "cookingRecipeItem",
        productId: record.id,
        front: { background: { assetId: card.cardBackground, variant: "card-background" } },
        image: card.image && { assetId: card.image, variant: "icon" },
      });
    }
  }
  for (const record of view.dishes?.series ?? []) group(record, "dish", record.dishIds);
  for (const record of [...(view.dressUp?.items ?? []), ...(view.dressUp?.toolSkins ?? [])])
    add({
      ...catalogBase(record),
      kind: "dressUp",
      category: record.category,
      colors: record.colors,
      materials: record.materials,
      styles: record.styles,
      acquisitionHints: "acquisitionHints" in record ? record.acquisitionHints : null,
    });
  for (const record of view.dressUp?.outfits ?? []) group(record, "dressUp", record.componentIds);
  for (const record of view.dressUp?.appearances ?? [])
    add({ ...catalogBase(record), kind: "appearance", category: record.category });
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
  neighbors = { commonUnlocks: [], neighbors: [] },
  starsea = { regions: [], islets: [], iconStyles: [] },
  vignettes = { templates: [], fallbackItems: [] },
  imageIndex = imageIndexFixture(catalog, hairDyeing),
}: {
  catalog: Catalog;
  gameplayTags: GameplayTags;
  hairDyeing?: HairDyeing;
  neighbors?: Neighbors;
  starsea?: Starsea;
  vignettes?: Vignettes;
  imageIndex?: ImageIndex;
}): typeof fetch {
  const dataset = {
    ...emptyDataset(fixtureContext, fixtureSource),
    conceptIcons: imageIndex.conceptIcons,
    gameplayTags,
    catalog,
    neighbors,
    starsea,
    vignettes,
    hairDyeing,
  };
  const responses = new Map<string, string>();
  projectPages(dataset, imageIndex, (key, data) => {
    responses.set(pagePath(dataset.context.locale, key), JSON.stringify(data));
  });
  return (input) => {
    const url = input instanceof Request ? input.url : String(input);
    const entry = [...responses].find(([key]) => url.endsWith(key));
    return Promise.resolve(new Response(entry?.[1] ?? "missing", { status: entry ? 200 : 404 }));
  };
}

export function tagsFixture(): GameplayTags {
  return { tags: [] };
}

const tagFacets = [
  ["colors", "颜色"],
  ["materials", "材质"],
  ["styles", "艺术风格"],
  ["origins", "产区分类"],
] as const;

function facetTag(gameplayTags: GameplayTags, rootName: string, label: string): number {
  const nextId = () => Math.max(0, ...gameplayTags.tags.map((tag) => tag.id)) + 1;
  let root = gameplayTags.tags.find((tag) => tag.internalName === rootName);
  if (!root) {
    root = { id: nextId(), internalName: rootName, displayName: rootName, parentId: null };
    gameplayTags.tags.push(root);
  }
  let tag = gameplayTags.tags.find((tag) => tag.internalName === label && tag.parentId === root.id);
  if (!tag) {
    tag = { id: nextId(), internalName: label, displayName: label, parentId: root.id };
    gameplayTags.tags.push(tag);
  }
  return tag.id;
}

// 默认补齐各种类的可空字段，并把颜色等文本属性映射为对应标签树。
const kindDefaults: Record<string, Record<string, unknown>> = {
  furniture: { category: null, furnitureCategory: null, size: null },
  inspoCard: {},
  dressUp: { category: null },
  appearance: { category: null },
  creature: {
    category: null,
    scientificName: null,
    region: null,
    habitat: null,
    activeSeasons: null,
    activeTimes: null,
    activeWeather: null,
    size: null,
  },
  plant: { category: null, flowerColors: null, drops: null },
  dish: { strength: null, effects: null, cooking: null },
  material: {},
  seed: {},
  neighborOutfit: {
    category: null,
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
        quality: null,
        memberIds: null,
        flowerHybridization: null,
        ...(raw.memberKind === "furniture" || raw.memberKind === "dressUp"
          ? { acquisitionHints: null }
          : {}),
        ...raw,
      } as Collection);
      continue;
    }
    const tagIds = new Set(Array.isArray(raw.tagIds) ? (raw.tagIds as number[]) : []);
    for (const [key, rootName] of tagFacets) {
      const value = raw[key];
      delete raw[key];
      const labels = Array.isArray(value) ? value : typeof value === "string" ? [value] : [];
      for (const label of labels)
        if (typeof label === "string") tagIds.add(facetTag(gameplayTags, rootName, label));
    }
    catalog.items.push({
      description: null,
      image: null,
      quality: null,
      acquisitionHints: null,
      ...kindDefaults[String(raw.kind)],
      ...raw,
      tagIds: [...tagIds],
    } as Item);
  }
}

export function projectFixtureCatalog(
  catalog: Catalog,
  imageIndex: ImageIndex,
  tagIndex: GameplayTagIndex,
) {
  return createOmnidexProjections(createOmnidexIndexes(catalog, imageIndex, tagIndex));
}

export function catalogDetailFixture(...options: Parameters<typeof createCatalogIndex>) {
  return createCatalogDetailData(createCatalogIndex(...options));
}

export function loadCategoryDetail<Category extends CatalogEntryDetail["category"]>(
  category: Category,
  id: string,
): Promise<Extract<CatalogEntryDetail, { category: Category }>["detail"]>;
export async function loadCategoryDetail(category: CatalogEntryDetail["category"], id: string) {
  const { model } = await loadCatalogEntry(id);
  if (model.category !== category) throw new Error(`Unexpected detail category ${model.category}`);
  return model.detail;
}
