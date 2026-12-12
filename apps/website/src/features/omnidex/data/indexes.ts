import { createImageResolver, type ImageIndex } from "@loomix/schema/assets";
import {
  createRecordTagResolver,
  hasCatalogItemDetail,
  type Catalog,
  type Collection,
  type ListedItem,
} from "@loomix/schema/catalog";
import type { GameplayTagIndex } from "@loomix/schema/gameplay-tags";
import { directOptions } from "./tag-facets";
import { createIngredientTagSource } from "../ingredients/tag-source";
import { indexCatalogCards } from "../cards/data";
import { indexConceptImages } from "./concept-images";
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
  let cards: ReturnType<typeof indexCatalogCards> | undefined;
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
      return (cards ??= indexCatalogCards(catalog, imageIndex));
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
            browsable: hasCatalogItemDetail(item) && item.kind !== "neighborOutfit",
            card: this.cards.byId.get(item.id),
          },
        ]),
      ));
    },
    tagsFor: (record: { tagIds: readonly number[] }, facet: Parameters<typeof resolveTags>[1]) => {
      const options = directOptions(
        tagIndex,
        resolveTags(record, facet).map((tag) => tag.id),
      );
      return options.length ? options : null;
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
