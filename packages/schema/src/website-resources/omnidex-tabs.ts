import { z } from "zod";
import { AreaLoadSchema, CookingRecipeSchema, RaritySchema } from "../catalog/index.ts";
import { IdSchema } from "../common/identity.ts";

const label = z.string();
const labels = label.array();
const ids = IdSchema.array();
const image = z.string().nullable();
const count = z.number().int().nonnegative();
const named = z.strictObject({ id: IdSchema, name: label });
const seasonMark = named.extend({
  image,
  exchange: z.strictObject({ neighborId: IdSchema, keepsakeId: IdSchema }).optional(),
});
export type SeasonMark = z.infer<typeof seasonMark>;
const cardRow = named.extend({ image, rarity: RaritySchema.nullable() });
const describedRow = cardRow.extend({ description: label.nullable() });
const choice = z.strictObject({ value: label, label });
const plantRow = describedRow.extend({ flowerColors: choice.array(), seeds: cardRow.array() });
const facet = z.strictObject({ label, options: choice.array(), fullWidth: z.boolean().optional() });
const plantFacets = facet
  .extend({
    key: z.enum([
      "groups",
      "categories",
      "rarities",
      "galaxies",
      "series",
      "harvestCounts",
      "flowerColors",
    ]),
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
      "rarities",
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
  "plants/items": plantsTab.extend({
    view: z.literal("items"),
    rows: plantRow
      .extend({
        classificationTags: choice.extend({ chipLabel: label.optional() }).array(),
        group: choice.nullable(),
        originGalaxy: choice.array().nullable(),
        harvestCount: count.nullable(),
        areaLoad: AreaLoadSchema,
      })
      .array(),
    series: named.extend({ plantIds: ids.nullable() }).array(),
  }),
  "plants/series": plantsTab.extend({
    view: z.literal("series"),
    rows: plantRow
      .extend({
        categories: labels,
        galaxies: choice.array(),
        harvestCounts: count.array(),
        memberCount: count.nullable(),
      })
      .array(),
  }),
  "plants/seeds": plantsTab.extend({
    view: z.literal("seeds"),
    rows: describedRow
      .extend({ harvestCount: count.nullable(), productIds: ids, areaLoad: AreaLoadSchema })
      .array(),
    series: named.extend({ plantIds: ids.nullable() }).array(),
    products: cardRow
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
  "plants/stocks": plantsTab.extend({
    view: z.literal("stocks"),
    rows: cardRow
      .extend({
        stockCategory: z.enum(["cropPlant", "flowerPlant", "growthStage"]),
        areaLoad: AreaLoadSchema,
        harvest: cardRow.optional(),
      })
      .array(),
  }),
  "dishes/items": dishesTab.extend({
    view: z.literal("items"),
    rows: cardRow
      .extend({
        aliases: labels.optional(),
        difficulty: choice.nullable(),
        strength: z.number().nullable(),
        tastes: CookingRecipeSchema.shape.tastes,
        galaxyFlavor: choice.array().nullable(),
        cookware: choice.nullable(),
        unlock: choice.nullable(),
        effects: choice.array(),
      })
      .array(),
    facets: dishFacets,
    series: named.extend({ dishIds: ids.nullable() }).array(),
    ingredientTags,
    ingredientCandidates: z.tuple([IdSchema, ids]).array(),
  }),
  "dishes/series": dishesTab.extend({
    view: z.literal("series"),
    rows: describedRow
      .extend({
        memberCount: count.nullable(),
        preview: cardRow.array().max(6),
      })
      .array(),
    facets: dishFacets,
  }),
  "dishes/ingredients": dishesTab.extend({
    view: z.literal("ingredients"),
    rows: cardRow
      .extend({
        recipeCount: count,
        aliases: labels.optional(),
        themeSeasons: seasonMark.array().optional(),
      })
      .array(),
    ingredientTags,
  }),
};

export type OmnidexTabPath = keyof typeof omnidexTabSchemas;
export type OmnidexTabDocument<Path extends OmnidexTabPath> = z.infer<
  (typeof omnidexTabSchemas)[Path]
>;
export const omnidexTabPaths = Object.keys(omnidexTabSchemas) as OmnidexTabPath[];
