import { z } from "zod";
import {
  CookingChanceSourceSchema,
  DishEffectSchema,
  DropSchema,
  ItemAmountSchema,
  RecipeSlotSchema,
  ShopSchema,
  TastesSchema,
  UnlockConditionSchema,
} from "@loomix/schema/catalog";
import { IdSchema as id } from "@loomix/schema/common";
import {
  categorizedEntry,
  conceptImage,
  entryLink,
  entryName,
  entrySummary,
  image,
  ingredientItem,
  ingredientUsage,
  inspoCard,
  purchaseQuotes,
  sourceTrees,
  textList,
} from "../data/document-fields.ts";
import { catalogEntryPath } from "../entry-links.ts";
import { categoryNames } from "../category.ts";
import { plantDetail } from "../plants/detail-document.ts";
import { parseDetailId } from "../../../paths.ts";

const furniture = categorizedEntry.extend({
  furnitureCategory: z.string().nullable(),
  size: z.string().nullable(),
  colors: textList,
  materials: textList,
  inspoCards: inspoCard.array(),
});
const furnitureDetail = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("item"),
    record: furniture,
    recipes: inspoCard
      .extend({
        materials: ItemAmountSchema.extend({ item: ingredientItem }).array().nullable(),
        materialsIncomplete: z.boolean(),
        sourceTrees: entryLink.extend({ sources: DropSchema.shape.source.array() }).array(),
      })
      .array(),
  }),
  z.object({
    kind: z.literal("set"),
    record: entrySummary.extend({
      seriesName: z.string().nullable(),
      componentIds: id.array().nullable(),
    }),
    items: furniture.array().nullable(),
  }),
]);

const dressUp = categorizedEntry.extend({
  colors: textList,
  materials: textList,
  styles: textList,
  acquisitionHints: textList.optional(),
});
const dressUpDetail = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("item"), record: dressUp }),
  z.object({
    kind: z.literal("set"),
    record: entrySummary.extend({
      outfitName: z.string().nullable(),
      componentIds: id.array().nullable(),
    }),
    items: dressUp.array().nullable(),
  }),
  z.object({
    kind: z.literal("appearance"),
    record: categorizedEntry.extend({
      unlockCards: entryName
        .extend({ background: image, shops: purchaseQuotes, acquisitionHints: textList })
        .array(),
    }),
  }),
  z.object({
    kind: z.literal("neighborOutfit"),
    record: entrySummary,
    slotName: z.string().nullable(),
    modelSizes: z.string(),
  }),
]);

const habit = z.object({ label: z.string(), icon: conceptImage.nullable() });
const creature = categorizedEntry.extend({
  habitValues: z.object({ activeTimes: habit.array(), activeWeather: habit.array() }),
  scientificName: z.string().nullable(),
  region: textList,
  habitat: textList,
  activeSeasons: textList,
  activeTimes: textList,
  activeWeather: textList,
  sizeRange: z.string().nullable(),
});
const creatureSeries = entrySummary.extend({
  seriesName: z.string().nullable(),
  creatureIds: id.array().nullable(),
});
const creatureDetail = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("item"),
    record: creature,
    cooking: ingredientUsage.nullable(),
    series: creatureSeries.array(),
  }),
  z.object({
    kind: z.literal("series"),
    record: creatureSeries,
    items: creature.array().nullable(),
  }),
]);

const dish = entrySummary.extend({
  recipeItems: entryLink
    .extend({ cookingProductId: id, cardBackground: image, acquisitionHints: textList })
    .array(),
  difficulty: z.string().nullable(),
  galaxyFlavor: textList,
  cookware: z.string().nullable(),
  strength: z.number().nullable(),
  difficultyIcon: conceptImage.nullable(),
  cookwareIcon: conceptImage.nullable(),
  effects: DishEffectSchema.extend({ icon: conceptImage.nullable().optional() }).array().nullable(),
  tastes: TastesSchema.nullable(),
  unlockCondition: UnlockConditionSchema.nullable().optional(),
  chanceSource: CookingChanceSourceSchema.nullable(),
  slots: RecipeSlotSchema.array(),
});
const dishSeries = entrySummary.extend({
  seriesName: z.string().nullable(),
  dishIds: id.array().nullable(),
});
const conditionToken = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("tag"), tagId: id, label: z.string(), resolved: z.boolean() }),
  z.object({ kind: z.literal("operator"), value: z.enum(["且", "或"]) }),
  z.object({ kind: z.literal("punctuation"), value: z.enum(["(", ")"]) }),
]);
const dishSlot = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("item"), position: id, item: ingredientItem.nullable() }),
  z.object({
    kind: z.literal("tags"),
    position: id,
    conditionTokens: conditionToken.array(),
    candidates: ingredientItem.array(),
  }),
]);
const dishDetail = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("item"),
    record: dish,
    slots: dishSlot.array(),
    series: dishSeries.array(),
    hasUnconfirmedSeriesMembership: z.boolean(),
  }),
  z.object({ kind: z.literal("series"), record: dishSeries, items: dish.array().nullable() }),
]);

const miscellaneousDetail = z.object({
  record: entrySummary,
  sourceTrees,
  cooking: ingredientUsage.nullable(),
  furnitureUses: z
    .object({ furniture, recipes: entryName.extend({ quantity: id }).array() })
    .array(),
});
export const destinationParams = z.object({
  id: z.string().refine((value) => parseDetailId(value) !== null),
});
export const catalogDestination = z.object({
  to: z.literal(catalogEntryPath),
  params: destinationParams,
  search: z.object({}),
  hash: z.string().optional(),
});
const payments = z.object({
  shops: ShopSchema.array(),
  rows: entryLink
    .extend({
      category: z.enum(categoryNames),
      destination: catalogDestination.optional(),
      amount: z.number(),
      fromMinimum: z.boolean(),
      supplemental: z.object({ key: z.string(), label: z.string(), amount: z.number() }).array(),
    })
    .array(),
});

const model = z.object({
  navigation: z
    .object({
      key: z.string(),
      label: z.string(),
      entries: entryLink.extend({ label: z.string().optional() }).array(),
    })
    .array(),
});
export const catalogDetailModel = z.discriminatedUnion("category", [
  model.extend({ category: z.literal("furniture"), detail: furnitureDetail }),
  model.extend({ category: z.literal("dressUp"), detail: dressUpDetail }),
  model.extend({ category: z.literal("creatures"), detail: creatureDetail }),
  model.extend({ category: z.literal("plants"), detail: plantDetail }),
  model.extend({ category: z.literal("dishes"), detail: dishDetail }),
  model.extend({
    category: z.literal("miscellaneous"),
    detail: miscellaneousDetail,
    payments: payments.nullable(),
  }),
]);
