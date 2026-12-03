import { createImageResolver, type ImageIndex } from "@loomix/schema/assets";
import {
  createRecordTagResolver,
  hasCatalogItemDetail,
  type Catalog,
  type Collection,
  type ListedItem,
} from "@loomix/schema/catalog";
import { tagLabel, type GameplayTagIndex } from "@loomix/schema/gameplay-tags";
import { createIngredientTagSource } from "../ingredients/tag-source";
import { indexCookingItems } from "../dishes/recipe-items";
import { indexConceptImages } from "./concept-images";
import { indexInspoCards } from "./inspo-card";
import { indexPurchaseQuotes } from "./purchase-quotes";
import { catalogCategory } from "../category";
import type { CatalogEntrySummary, IngredientItem } from "./entry";
import { indexListedItems } from "./listed-items";

export function createOmnidexIndexes(
  catalog: Catalog,
  imageIndex: ImageIndex,
  tagIndex: GameplayTagIndex,
) {
  const image = createImageResolver(imageIndex);
  const listed = catalog.items.filter(hasCatalogItemDetail);
  const resolveTags = createRecordTagResolver(tagIndex);
  let icons: ReturnType<typeof indexConceptImages> | undefined;
  let cards: ReturnType<typeof indexInspoCards> | undefined;
  let cookingItems: ReturnType<typeof indexCookingItems> | undefined;
  let purchaseQuotes: ReturnType<typeof indexPurchaseQuotes> | undefined;
  let ingredientTagSource: ReturnType<typeof createIngredientTagSource> | undefined;
  let ingredientItemsById: Map<number, IngredientItem> | undefined;
  return {
    catalog,
    imageIndex,
    tagIndex,
    image,
    listed,
    get icons() {
      return (icons ??= indexConceptImages(imageIndex.conceptIcons, image));
    },
    get cards() {
      return (cards ??= indexInspoCards(catalog, imageIndex));
    },
    get cookingItems() {
      return (cookingItems ??= indexCookingItems(catalog, image));
    },
    get purchaseQuotes() {
      return (purchaseQuotes ??= indexPurchaseQuotes(catalog, image));
    },
    get ingredientTagSource() {
      return (ingredientTagSource ??= createIngredientTagSource(tagIndex, listed));
    },
    get ingredientItemsById() {
      return (ingredientItemsById ??= new Map(
        Array.from(indexListedItems(catalog.items).values(), (item) => [
          item.id,
          {
            id: item.id,
            name: item.name,
            description: item.description,
            quality: item.quality,
            image: image(item.image),
            catalogCategory: catalogCategory(item),
            classification: "category" in item ? item.category : null,
            browsable: hasCatalogItemDetail(item) && item.kind !== "neighborOutfit",
            ...this.cookingItems.byId.get(item.id),
          },
        ]),
      ));
    },
    tagsFor: (record: { tagIds: readonly number[] }, facet: Parameters<typeof resolveTags>[1]) => {
      const tags = resolveTags(record, facet);
      return tags.length ? tags.map(tagLabel) : null;
    },
    base: (
      record: Pick<ListedItem | Collection, "id" | "name" | "description" | "quality" | "image">,
    ): CatalogEntrySummary => {
      return {
        id: record.id,
        name: record.name,
        description: record.description,
        quality: record.quality,
        image: image(record.image),
      };
    },
  };
}

export type OmnidexIndexes = ReturnType<typeof createOmnidexIndexes>;
