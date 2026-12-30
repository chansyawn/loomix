import { z } from "zod";
import { ImageRefSchema } from "../assets/index.ts";
import { RaritySchema } from "../catalog/items.ts";
import { ItemAmountSchema } from "../catalog/recipes.ts";
import { IdSchema, NullableTextSchema } from "../common/identity.ts";

const tag = z.string().min(1);
const channel = z.number().int().min(0).max(255);
const rgba = z.tuple([channel, channel, channel, channel]);
const icon = ImageRefSchema.extend({ variant: z.literal("icon") }).nullable();

export const FlowerCostsSchema = z
  .strictObject({
    rarity: RaritySchema.describe("Matches the zero-based rarity of a flower in catalog.items."),
    quantity: IdSchema.describe(
      "Number of flowers required for this input, even when paired with another rarity.",
    ),
  })
  .array()
  .refine(
    (costs) => costs.every(({ rarity }, i) => i === 0 || costs[i - 1]!.rarity < rarity),
    "Flower costs must be unique and ordered by rarity",
  )
  .describe(
    "Quantities per flower type, in ascending rarity order. Look up each input separately. Leave the quantity unknown when the flower has no recorded rarity.",
  );

export const HairDyeingSchema = z.strictObject({
  flowerCosts: FlowerCostsSchema,
  hairstyleConfigs: z
    .strictObject({
      itemId: IdSchema,
      regions: z
        .strictObject({
          id: IdSchema,
          name: tag,
          colorGroupIds: IdSchema.array().nullable(),
          defaultColorBlockId: IdSchema.nullable(),
        })
        .array(),
    })
    .array(),
  flowerInputs: z
    .strictObject({
      itemId: IdSchema,
      colorTags: tag
        .array()
        .min(1)
        .max(2)
        .describe(
          "Stable matching keys across languages. For two tags, resolve their pair before combining this flower with another.",
        ),
    })
    .array(),
  flowerRules: z
    .strictObject({
      id: IdSchema,
      groupId: IdSchema,
      outputTag: NullableTextSchema,
      singleTag: NullableTextSchema,
      pairTags: z.tuple([tag, tag]).nullable(),
    })
    .refine((rule) => rule.singleTag !== null || rule.pairTags !== null, "Missing flower match key")
    .array()
    .describe(
      "Match one color to singleTag or an unordered pair to pairTags. The selected groupId identifies a color group, not a specific shade.",
    ),
  colorGroups: z
    .strictObject({
      id: IdSchema,
      name: NullableTextSchema,
      colorBlockIds: IdSchema.array(),
      displayColor: rgba,
      icon,
      unlock: z.strictObject({
        mode: z.enum(["full", "partial", "colorful"]),
        sort: z.number().int().nonnegative(),
        flowerMatchEnabled: z.boolean(),
        unlockCost: ItemAmountSchema.nullable(),
        dyeCost: ItemAmountSchema.nullable(),
      }),
    })
    .array(),
  colorBlocks: z
    .strictObject({
      id: IdSchema,
      displayColor: rgba,
      visualKind: z.enum(["tint", "texture", "materialReplacement"]),
      icon,
    })
    .array(),
});

export type HairDyeing = z.infer<typeof HairDyeingSchema>;
export const parseHairDyeing = (input: unknown): HairDyeing => HairDyeingSchema.parse(input);
export const emptyHairDyeing = (): HairDyeing => ({
  flowerCosts: [],
  hairstyleConfigs: [],
  flowerInputs: [],
  flowerRules: [],
  colorGroups: [],
  colorBlocks: [],
});
