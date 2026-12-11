import { z } from "zod";
import { CookingRecipeSchema, QualitySchema } from "../catalog/index.ts";
import { IdSchema } from "../common/identity.ts";

const label = z.string();
const labels = label.array();
const ids = IdSchema.array();
const image = z.string().nullable();
const count = z.number().int().nonnegative();
const named = z.strictObject({ id: IdSchema, name: label });
const pictured = named.extend({ image });
const cardRow = pictured.extend({ quality: QualitySchema.nullable() });
const describedRow = cardRow.extend({ description: label.nullable() });
const plantRow = describedRow.extend({ flowerColors: labels, seeds: pictured.array() });
const option = z.strictObject({
  value: label,
  label,
  localized: z.boolean().optional(),
  icon: z.strictObject({ file: label, tone: z.enum(["original", "monochrome"]) }).optional(),
});
const facet = z.strictObject({ label, options: option.array(), fullWidth: z.boolean().optional() });
const plantFacets = facet
  .extend({
    key: z.enum(["categories", "qualities", "galaxies", "series", "harvestCounts", "flowerColors"]),
  })
  .array();
const dishFacets = facet
  .extend({
    key: z.enum([
      "difficulties",
      "difficultyRequirements",
      "tastes",
      "galaxyFlavors",
      "cookwares",
      "effects",
      "qualities",
      "series",
    ]),
  })
  .array();
const plantsTab = z.strictObject({
  viewCounts: z.strictObject({ items: count, series: count, seeds: count, stocks: count }),
  facets: plantFacets,
});
const dishesTab = z.strictObject({
  viewCounts: z.strictObject({ items: count, series: count, ingredients: count }),
});
const ingredientGroups = z.enum([
  "ingredientCategories",
  "ingredientColors",
  "ingredientQualities",
]);
const ingredientTags = z.strictObject({
  tags: named
    .extend({ internalName: label, parentId: IdSchema.nullable(), group: ingredientGroups })
    .array(),
  visibleIds: ids,
  tagIdsByItemId: z.tuple([IdSchema, ids]).array(),
  groupRootIds: z.record(ingredientGroups, ids),
});

export const omnidexTabSchemas = {
  "lists/plants/items": plantsTab.extend({
    view: z.literal("items"),
    rows: plantRow
      .extend({
        classificationTags: z
          .strictObject({
            value: label,
            label,
            chipLabel: label.optional(),
            localized: z.boolean().optional(),
          })
          .array(),
        originGalaxy: labels.nullable(),
        harvestCount: count.nullable(),
      })
      .array(),
    series: named.extend({ plantIds: ids.nullable() }).array(),
  }),
  "lists/plants/series": plantsTab.extend({
    view: z.literal("series"),
    rows: plantRow
      .extend({
        categories: labels,
        galaxies: labels,
        harvestCounts: count.array(),
        memberCount: count.nullable(),
      })
      .array(),
  }),
  "lists/plants/seeds": plantsTab.extend({
    view: z.literal("seeds"),
    rows: describedRow.extend({ harvestCount: count.nullable(), productIds: ids }).array(),
    series: named.extend({ plantIds: ids.nullable() }).array(),
    products: pictured
      .extend({
        browsable: z.boolean().optional(),
        card: z
          .strictObject({
            kind: z.enum(["inspoCard", "cookingRecipeItem", "appearanceUnlockCard"]),
            targetId: IdSchema,
            face: z.strictObject({
              background: z
                .strictObject({ file: label, width: IdSchema, height: IdSchema })
                .nullable(),
              foreground: image,
            }),
          })
          .optional(),
      })
      .array(),
  }),
  "lists/plants/stocks": plantsTab.extend({
    view: z.literal("stocks"),
    rows: cardRow
      .extend({
        stockCategory: z.enum(["cropPlant", "flowerPlant", "growthStage"]),
        harvest: pictured.optional(),
      })
      .array(),
  }),
  "lists/dishes/items": dishesTab.extend({
    view: z.literal("items"),
    rows: cardRow
      .extend({
        difficulty: label.nullable(),
        tastes: CookingRecipeSchema.shape.tastes,
        galaxyFlavor: labels.nullable(),
        cookware: label.nullable(),
        unlockLabel: label.nullable(),
        effectLabels: labels,
      })
      .array(),
    facets: dishFacets,
    series: named.extend({ dishIds: ids.nullable() }).array(),
    ingredientTags,
    ingredientCandidates: z.tuple([IdSchema, ids]).array(),
  }),
  "lists/dishes/series": dishesTab.extend({
    view: z.literal("series"),
    rows: describedRow
      .extend({
        memberCount: count.nullable(),
        preview: pictured.array().max(6),
      })
      .array(),
    facets: dishFacets,
  }),
  "lists/dishes/ingredients": dishesTab.extend({
    view: z.literal("ingredients"),
    rows: cardRow.extend({ recipeCount: count }).array(),
    ingredientTags,
  }),
};

export type OmnidexTabPath = keyof typeof omnidexTabSchemas;
export type OmnidexTabDocument<Path extends OmnidexTabPath> = z.infer<
  (typeof omnidexTabSchemas)[Path]
>;
export const omnidexTabPaths = Object.keys(omnidexTabSchemas) as OmnidexTabPath[];
