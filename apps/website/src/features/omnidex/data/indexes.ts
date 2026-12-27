import type { SeasonMarks } from "@/features/seasons/relations";
import { searchAliases } from "@loomix/schema/website-resources";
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
import { createIngredientTagSource } from "@/features/dishes/ingredients/tag-source";
import { indexOmnidexCards } from "../cards/data";
import { indexConceptImages } from "./concept-images";
import { indexPurchaseQuotes } from "./purchase-quotes";
import { omnidexCategory } from "../category";
import type { OmnidexEntrySummary, IngredientItem } from "./entry";
import { indexListedItems, itemAliases } from "./listed-items";

export function createOmnidexIndexes(
  catalog: Catalog,
  imageIndex: ImageIndex,
  tagIndex: GameplayTagIndex,
  seasons?: SeasonMarks,
) {
  const image = createImageResolver(imageIndex);
  const detailItems = catalog.items.filter(hasCatalogItemDetail);
  const resolveTags = createRecordTagResolver(tagIndex);
  let icons: ReturnType<typeof indexConceptImages> | undefined;
  let cards: ReturnType<typeof indexOmnidexCards> | undefined;
  let purchaseQuotes: ReturnType<typeof indexPurchaseQuotes> | undefined;
  let ingredientTagSource: ReturnType<typeof createIngredientTagSource> | undefined;
  let ingredientItemsById: Map<number, IngredientItem> | undefined;
  return {
    catalog,
    imageIndex,
    tagIndex,
    image,
    detailItems,
    get icons() {
      return (icons ??= indexConceptImages(imageIndex.conceptIcons, image));
    },
    get cards() {
      return (cards ??= indexOmnidexCards(catalog, imageIndex));
    },
    get purchaseQuotes() {
      return (purchaseQuotes ??= indexPurchaseQuotes(catalog, image));
    },
    get ingredientTagSource() {
      return (ingredientTagSource ??= createIngredientTagSource(tagIndex, detailItems));
    },
    get ingredientItemsById() {
      if (ingredientItemsById) return ingredientItemsById;
      const listedById = indexListedItems(catalog.items);
      return (ingredientItemsById = new Map(
        Array.from(listedById.values(), (item) => {
          const card = this.cards.byId.get(item.id);
          return [
            item.id,
            {
              id: item.id,
              name: item.name,
              ...(seasons?.has(item.id) && { themeSeasons: seasons.get(item.id) }),
              ...itemAliases(item, card && listedById.get(card.targetId)),
              description: item.description,
              rarity: item.rarity,
              image: image(item.image),
              omnidexCategory: omnidexCategory(item),
              browsable: hasCatalogItemDetail(item) && item.kind !== "neighborOutfit",
              card,
            },
          ];
        }),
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
      record: Pick<ListedItem | Collection, "id" | "name" | "description" | "rarity" | "image"> & {
        scientificName?: string | null;
      },
    ): OmnidexEntrySummary => {
      return {
        id: record.id,
        name: record.name,
        ...(seasons?.has(record.id) && { themeSeasons: seasons.get(record.id) }),
        ...searchAliases(record.name, record.scientificName),
        description: record.description,
        rarity: record.rarity,
        image: image(record.image),
      };
    },
  };
}

export type OmnidexIndexes = ReturnType<typeof createOmnidexIndexes>;
