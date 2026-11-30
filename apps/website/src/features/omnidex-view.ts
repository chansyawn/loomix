import {
  indexConceptImages,
  conceptValues,
  type NamedImages,
  type ConceptImage,
  type ConceptValue,
} from "./omnidex/concept-images.ts";
import { formatFurnitureSize } from "./furniture/size";
import { createRecordTagResolver, isListedItem } from "@loomix/schema/catalog";
import type {
  Catalog,
  Collection,
  CollectionMemberKind,
  DishEffect,
  ItemKind,
  Item,
  ItemOf,
  ListedItem,
  Quality,
  RecipeSlot,
  UnlockCondition,
  CookingRecipe,
} from "@loomix/schema/catalog";
import type { ImageIndex } from "@loomix/schema/assets";
import { createImageResolver } from "@loomix/schema/assets";
import { tagLabel } from "@loomix/schema/gameplay-tags";
import type { GameplayTagIndex } from "@loomix/schema/gameplay-tags";
import { createIngredientTagSource } from "./ingredients/tag-source";
import type { IngredientTagSource } from "./ingredients/tag-source";
import { buildPlantsData } from "./plants/catalog";
import type { PlantsData } from "./plants/model";
import { indexInspoCards, type InspoCardView } from "./omnidex/inspo-card";
import { indexCookingItems, type CookingRecipeItemView } from "./dishes/recipe-items";
import { indexPurchaseQuotes, purchasePriceSummary } from "./omnidex/purchase-quotes";
import type { ShopPurchaseQuotes } from "./omnidex/purchase-quotes";
export type { PlantItem, PlantSeries } from "./plants/model";
export type { DishEffect } from "@loomix/schema/catalog";

export interface CatalogEntrySummary {
  id: number;
  name: string;
  image: string | null;
  description: string | null;
  quality: Quality | null;
}
type CategorizedRecord = CatalogEntrySummary & { category: string | null };
export type FurnitureItem = CategorizedRecord & {
  furnitureCategory: string | null;
  size: string | null;
  colors: string[] | null;
  materials: string[] | null;
  inspoCards: InspoCardView[];
};
export type FurnitureMaterialUse = {
  furniture: FurnitureItem;
  recipes: { id: number; name: string; quantity: number }[];
};
export type CreatureItem = CategorizedRecord & {
  habitValues: { activeTimes: ConceptValue[]; activeWeather: ConceptValue[] };
  scientificName: string | null;
  region: string[] | null;
  habitat: string[] | null;
  activeSeasons: string[] | null;
  activeTimes: string[] | null;
  activeWeather: string[] | null;
  sizeRange: string | null;
};
export type DishItem = CatalogEntrySummary & {
  recipeItems: CookingRecipeItemView[];
  difficulty: string | null;
  galaxyFlavor: string[] | null;
  cookware: string | null;
  strength: number | null;
  difficultyIcon: ConceptImage | null;
  cookwareIcon: ConceptImage | null;
  effects: (DishEffect & { icon?: ConceptImage | null })[] | null;
  tastes: CookingRecipe["tastes"];
  unlockCondition: UnlockCondition | null | undefined;
  chanceSource: CookingRecipe["chanceSource"];
  slots: RecipeSlot[];
};
export type ClothingItem = CategorizedRecord & {
  colors: string[] | null;
  materials: string[] | null;
  styles: string[] | null;
};
export interface AppearanceUnlockCard {
  id: number;
  name: string;
  background: string;
  shops: ShopPurchaseQuotes[];
}
export type ClothingAppearance = CategorizedRecord & { unlockCards: AppearanceUnlockCard[] };
export type NeighborOutfitItem = CategorizedRecord &
  Pick<ItemOf<"neighborOutfit">, "bodyTypes"> & { priceLabel: string | null };
export type MiscellaneousItem = CatalogEntrySummary;
export type FurnitureSet = CatalogEntrySummary & {
  seriesName: string | null;
  componentIds: number[] | null;
};
export type ClothingOutfit = CatalogEntrySummary & {
  outfitName: string | null;
  componentIds: number[] | null;
};
export type CreatureSeries = CatalogEntrySummary & {
  seriesName: string | null;
  creatureIds: number[] | null;
};
export type DishSeries = CatalogEntrySummary & {
  seriesName: string | null;
  dishIds: number[] | null;
};
export type CatalogCategory =
  | "furniture"
  | "clothing"
  | "neighborOutfit"
  | "creatures"
  | "plants"
  | "dishes"
  | "miscellaneous";
export type IngredientItem = CatalogEntrySummary & {
  catalogCategory: CatalogCategory;
  // 通用物品视图的浏览资格；菜谱的关联链接另由成品 ID 定位。
  browsable?: boolean;
  cookingProductId?: number;
  cardBackground?: string | null;
};
export interface OmnidexView {
  purchaseQuotes: ReturnType<typeof indexPurchaseQuotes>;
  ingredientTagSource: IngredientTagSource;
  ingredientItemsById: Map<number, IngredientItem>;
  furniture: {
    categoryIcons?: NamedImages;
    typeIcons?: NamedImages;
    sets: FurnitureSet[];
    items: FurnitureItem[];
  };
  furnitureUsesByMaterialId: Map<number, FurnitureMaterialUse[]>;
  creatures: {
    categoryIcons?: NamedImages;
    habitIcons?: NamedImages;
    series: CreatureSeries[];
    items: CreatureItem[];
  };
  plants: PlantsData;
  dishes: {
    difficultyIcons?: NamedImages;
    cookwareIcons?: NamedImages;
    effectIcons?: NamedImages;
    series: DishSeries[];
    items: DishItem[];
  };
  clothing: {
    categoryIcons?: NamedImages;
    partIcons?: NamedImages;
    outfits: ClothingOutfit[];
    items: ClothingItem[];
    appearances: ClothingAppearance[];
    neighborOutfit: NeighborOutfitItem[];
  };
  miscellaneous: MiscellaneousItem[];
}

const categoryByKind = {
  furniture: "furniture",
  inspoCard: "furniture",
  clothing: "clothing",
  appearance: "clothing",
  neighborOutfit: "neighborOutfit",
  creature: "creatures",
  plant: "plants",
  growthStage: "plants",
  cropPlant: "plants",
  flowerPlant: "plants",
  seed: "plants",
  dish: "dishes",
  cookingRecipeItem: "dishes",
  material: "miscellaneous",
  reference: "miscellaneous",
} as const satisfies Record<ItemKind, CatalogCategory>;

export function catalogCategory(
  entry: { kind: ItemKind } | { memberKind: CollectionMemberKind },
): CatalogCategory {
  return categoryByKind["kind" in entry ? entry.kind : entry.memberKind];
}
export const isCollection = (entry: ListedItem | Collection): entry is Collection =>
  "memberKind" in entry;

export function hasCatalogItemDetail(item: Item) {
  return isListedItem(item) && item.kind !== "inspoCard" && item.kind !== "cookingRecipeItem";
}

export const displayValues = (values: readonly string[] | null): string | null =>
  values?.join("，") || null;
const sizeRange = (size: ItemOf<"creature">["size"]): string | null =>
  size ? `${size.min}–${size.max}${size.unit}` : null;

export function toOmnidexView(
  catalog: Catalog,
  imageIndex: ImageIndex,
  tagIndex: GameplayTagIndex,
  image = createImageResolver(imageIndex),
  icons = indexConceptImages(imageIndex.conceptIcons, image),
): OmnidexView {
  const cards = indexInspoCards(catalog, imageIndex);
  const cookingItems = indexCookingItems(catalog, image);
  const purchaseQuotes = indexPurchaseQuotes(catalog, image);
  const resolveTags = createRecordTagResolver(tagIndex);
  const tagsFor = (
    record: { tagIds: readonly number[] },
    facet: Parameters<typeof resolveTags>[1],
  ) => {
    const tags = resolveTags(record, facet);
    return tags.length ? tags.map(tagLabel) : null;
  };
  const base = (
    record: Pick<ListedItem | Collection, "id" | "name" | "description" | "quality" | "image">,
  ): CatalogEntrySummary => ({
    id: record.id,
    name: record.name,
    description: record.description,
    quality: record.quality,
    image: image(record.image),
  });
  const listed = catalog.items.filter(hasCatalogItemDetail);
  const view: OmnidexView = {
    purchaseQuotes,
    ingredientTagSource: createIngredientTagSource(tagIndex, listed),
    ingredientItemsById: new Map(),
    furniture: {
      categoryIcons: icons.tabs.get(4)?.byName,
      typeIcons: icons.furnitureTypes.byName,
      sets: [],
      items: [],
    },
    furnitureUsesByMaterialId: new Map(),
    creatures: {
      categoryIcons: icons.tabs.get(1)?.byName,
      habitIcons: icons.habits.byName,
      series: [],
      items: [],
    },
    plants: {
      stageSeedsById: new Map(),
      stocks: [],
      series: [],
      items: [],
      seeds: [],
      itemRefs: new Map(),
      sourceTreesByItemId: new Map(),
    },
    dishes: {
      difficultyIcons: icons.difficulties.byName,
      cookwareIcons: icons.cookware.byName,
      effectIcons: icons.effects.byName,
      series: [],
      items: [],
    },
    clothing: {
      categoryIcons: icons.tabs.get(5)?.byName,
      partIcons: icons.clothingParts.byName,
      outfits: [],
      items: [],
      appearances: [],
      neighborOutfit: [],
    },
    miscellaneous: [],
  };
  const unlockCards = new Map<number, AppearanceUnlockCard[]>();
  for (const item of catalog.items) {
    if (item.kind === "reference" && item.unlocksAppearanceId !== undefined && item.front) {
      const background = image(item.front.background);
      if (!background) throw new Error(`Missing appearance unlock card background ${item.id}`);
      const group = unlockCards.get(item.unlocksAppearanceId) ?? [];
      group.push({
        id: item.id,
        name: item.name,
        background,
        shops: purchaseQuotes.get(item.id) ?? [],
      });
      unlockCards.set(item.unlocksAppearanceId, group);
    }
    // 友邻服饰有独立详情，但与仅供引用物品一样，不参与通用关联视图的浏览与链接。
    view.ingredientItemsById.set(item.id, {
      id: item.id,
      name: item.name,
      description: item.description,
      quality: item.kind === "reference" ? null : item.quality,
      image: image(item.image),
      catalogCategory: catalogCategory(item),
      browsable: hasCatalogItemDetail(item) && item.kind !== "neighborOutfit",
      ...cookingItems.byId.get(item.id),
    });
  }
  for (const item of listed) {
    const common = base(item);
    switch (item.kind) {
      case "furniture":
        view.furniture.items.push({
          ...common,
          category: item.category,
          furnitureCategory: item.furnitureCategory,
          size: item.size && formatFurnitureSize(item.size),
          colors: tagsFor(item, "colors"),
          materials: tagsFor(item, "materials"),
          inspoCards: cards.byProduct.get(item.id) ?? [],
        });
        break;
      case "clothing":
        view.clothing.items.push({
          ...common,
          category: item.category,
          colors: tagsFor(item, "colors"),
          materials: tagsFor(item, "materials"),
          styles: tagsFor(item, "styles"),
        });
        break;
      case "appearance":
        view.clothing.appearances.push({
          ...common,
          category: item.category,
          unlockCards: unlockCards.get(item.id) ?? [],
        });
        break;
      case "neighborOutfit":
        view.clothing.neighborOutfit.push({
          ...common,
          category: item.category,
          bodyTypes: item.bodyTypes,
          priceLabel: purchasePriceSummary(purchaseQuotes.get(item.id)),
        });
        break;
      case "creature":
        view.creatures.items.push({
          ...common,
          category: item.category,
          habitValues: {
            activeTimes: conceptValues(item.activeTimes, icons.habits.byName),
            activeWeather: conceptValues(item.activeWeather, icons.habits.byName),
          },
          scientificName: item.scientificName,
          region: item.region,
          habitat: item.habitat,
          activeSeasons: item.activeSeasons,
          activeTimes: item.activeTimes,
          activeWeather: item.activeWeather,
          sizeRange: sizeRange(item.size),
        });
        break;
      case "dish":
        view.dishes.items.push({
          ...common,
          recipeItems: cookingItems.byProduct.get(item.id) ?? [],
          difficulty: item.cooking?.difficulty ?? null,
          galaxyFlavor: tagsFor(item, "origins"),
          cookware: item.cooking?.cookware ?? null,
          strength: item.strength,
          effects:
            item.effects?.map((effect) => ({
              ...effect,
              icon: icons.effects.byId.get(effect.effectId) ?? null,
            })) ?? null,
          difficultyIcon: item.cooking?.difficultyId
            ? (icons.difficulties.byId.get(item.cooking.difficultyId) ?? null)
            : null,
          cookwareIcon: item.cooking?.cookwareId
            ? (icons.cookware.byId.get(item.cooking.cookwareId) ?? null)
            : null,
          tastes: item.cooking?.tastes ?? null,
          unlockCondition: item.cooking?.unlockCondition,
          chanceSource: item.cooking?.chanceSource ?? null,
          slots: item.cooking?.slots ?? [],
        });
        break;
      case "material":
        view.miscellaneous.push(common);
        break;
    }
  }
  for (const collection of catalog.collections) {
    const common = base(collection);
    const memberIds = collection.memberIds;
    switch (collection.memberKind) {
      case "furniture":
        view.furniture.sets.push({
          ...common,
          seriesName: collection.name,
          componentIds: memberIds,
        });
        break;
      case "clothing":
        view.clothing.outfits.push({
          ...common,
          outfitName: collection.name,
          componentIds: memberIds,
        });
        break;
      case "creature":
        view.creatures.series.push({
          ...common,
          seriesName: collection.name,
          creatureIds: memberIds,
        });
        break;
      case "dish":
        view.dishes.series.push({ ...common, seriesName: collection.name, dishIds: memberIds });
        break;
      case "plant":
        break;
    }
  }
  for (const furniture of view.furniture.items) {
    const uses = new Map<number, FurnitureMaterialUse["recipes"]>();
    for (const card of furniture.inspoCards)
      for (const { itemId, quantity } of card.materials ?? []) {
        const recipes = uses.get(itemId) ?? [];
        recipes.push({ id: card.id, name: card.name, quantity });
        uses.set(itemId, recipes);
      }
    for (const [itemId, recipes] of uses) {
      const entries = view.furnitureUsesByMaterialId.get(itemId) ?? [];
      entries.push({ furniture, recipes });
      view.furnitureUsesByMaterialId.set(itemId, entries);
    }
  }
  view.plants = buildPlantsData(
    catalog,
    imageIndex,
    view.ingredientItemsById,
    tagIndex,
    cards.byId,
  );
  view.plants.categoryIcons = icons.tabs.get(2)?.byName;
  return view;
}
