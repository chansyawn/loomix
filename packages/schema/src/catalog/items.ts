import { z } from "zod";
import { IdSchema, NullableTextSchema } from "../common/identity.ts";
import { ImageRefSchema } from "../assets/index.ts";
import { RewardSchema } from "./rewards.ts";
import { GrowthSchema } from "./growth.ts";
import { CookingRecipeSchema, CraftingRecipeSchema, ItemAmountSchema } from "./recipes.ts";
import { ShopIdSchema } from "./purchase.ts";

const tab = z.strictObject({ id: IdSchema, label: z.string().min(1) }).optional();
const displays = z
  .strictObject({ value: z.string().min(1), label: z.string().min(1) })
  .array()
  .min(1)
  .nullable();
const acquisitionHints = z
  .string()
  .refine((text) => text.trim().length > 0)
  .array()
  .min(1)
  .refine((hints) => new Set(hints).size === hints.length)
  .nullable();

export const RaritySchema = z.number().int().min(0).max(4);
export const AreaLoadSchema = z.number().int().nonnegative().nullable();
export const CropMarketRangeSchema = z
  .strictObject({ min: IdSchema, max: IdSchema })
  .refine(({ min, max }) => min <= max, "Invalid crop market price range");
export type CropMarketRange = z.infer<typeof CropMarketRangeSchema>;
export const BodyTypeSchema = z.enum(["small", "medium", "big"]);
export const DropSchema = z.strictObject({
  itemId: IdSchema,
  source: z.enum(["fruit", "felling"]),
});
export const DishEffectSchema = z.strictObject({
  effectId: IdSchema,
  name: NullableTextSchema,
  description: NullableTextSchema,
  level: IdSchema.nullable(),
  uses: IdSchema.nullable(),
  durationSeconds: IdSchema.nullable(),
});

const listed = {
  id: IdSchema,
  name: z.string().min(1),
  description: NullableTextSchema,
  image: ImageRefSchema.nullable(),
  rarity: RaritySchema.nullable(),
};
const item = z.strictObject({ ...listed, tagIds: IdSchema.array(), acquisitionHints });

const giftBoxSource = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("visitorGift"), itemId: IdSchema }),
  z.strictObject({ kind: z.literal("otherBox"), itemId: IdSchema }),
  z.strictObject({ kind: z.literal("shop"), shopId: ShopIdSchema }),
]);

export const GiftBoxSchema = z.strictObject({
  kind: z.literal("random"),
  rewards: ItemAmountSchema.extend({
    itemId: IdSchema.clone(),
    weight: IdSchema.clone(),
  })
    .array()
    .min(1),
  sources: giftBoxSource.array(),
});
export type GiftBox = z.infer<typeof GiftBoxSchema>;
export type GiftBoxSource = GiftBox["sources"][number];

const cardFront = z.strictObject({
  background: ImageRefSchema.extend({ variant: z.literal("card-background") }),
});

export const ItemSchema = z.discriminatedUnion("kind", [
  item.extend({
    kind: z.literal("furniture"),
    areaLoad: AreaLoadSchema,
    furnitureType: z.strictObject({ id: IdSchema, label: NullableTextSchema }).nullable(),
    size: z.strictObject({ width: z.number().positive(), depth: z.number().positive() }).nullable(),
  }),
  item.extend({
    kind: z.literal("inspoCard"),
    inspoBoxId: IdSchema.nullable(),
    craftingRecipe: CraftingRecipeSchema,
    front: cardFront.extend({ background: cardFront.shape.background.nullable() }),
  }),
  item.extend({
    kind: z.literal("cookingRecipeItem"),
    dishId: IdSchema,
    front: cardFront,
  }),
  item.extend({
    kind: z.literal("clothing"),
    omnidexTab: tab,
    toolSkin: z.literal(true).optional(),
  }),
  item.extend({
    kind: z.literal("appearance"),
    hairstyle: z.literal(true).optional(),
    initiallyAvailable: z.literal(true).optional(),
  }),
  item.extend({
    kind: z.literal("appearanceUnlockCard"),
    unlocksAppearanceId: IdSchema,
    front: cardFront.nullable(),
  }),
  item.extend({ kind: z.literal("neighborHouseBlueprint") }),
  item.extend({
    kind: z.literal("neighborOutfit"),
    slotId: IdSchema,
    slotName: NullableTextSchema,
    neighborId: IdSchema.nullable(),
    playerItemId: IdSchema.nullable(),
    bodyTypes: BodyTypeSchema.array().min(1),
  }),
  item.extend({
    kind: z.literal("creature"),
    scientificName: NullableTextSchema,
    region: displays,
    habitat: displays,
    activeSeasons: displays,
    activeTimes: displays,
    activeWeather: displays,
    size: z
      .strictObject({
        min: z.number().nonnegative(),
        max: z.number().nonnegative(),
      })
      .nullable(),
  }),
  item.extend({
    kind: z.literal("plant"),
    areaLoad: AreaLoadSchema.optional(),
    plantType: z.enum(["flower", "crop"]).optional(),
    marketPriceRange: CropMarketRangeSchema.optional(),
    omnidexTab: tab,
    flowerColorTagIds: IdSchema.array().min(1).nullable(),
    drops: DropSchema.array().min(1).nullable(),
  }),
  item.extend({ kind: z.literal("seed"), growth: GrowthSchema, areaLoad: AreaLoadSchema }),
  item.extend({ kind: z.literal("growthStage"), areaLoad: AreaLoadSchema }),
  item.extend({ kind: z.literal("cropPlant"), harvestItemId: IdSchema, areaLoad: AreaLoadSchema }),
  item.extend({
    kind: z.literal("flowerPlant"),
    areaLoad: AreaLoadSchema,
    harvestItemId: IdSchema.describe("Harvested flower. References catalog.items[].id."),
    seedlingItemId: IdSchema.describe("Matching seedling. References catalog.items[].id."),
    budItemId: IdSchema.describe("Matching bud. References catalog.items[].id."),
  }),
  item.extend({
    kind: z.literal("dish"),
    areaLoad: AreaLoadSchema,
    strength: z.number().int().positive().nullable(),
    effects: DishEffectSchema.array().min(1).nullable(),
    cookingRecipe: CookingRecipeSchema.nullable(),
  }),
  item.extend({ kind: z.literal("material") }),
  item.extend({ kind: z.literal("utilityItem"), giftBox: GiftBoxSchema.optional() }),
  item.extend({
    kind: z.literal("lucaFruit"),
    position: z.enum(["grass", "coast", "river", "cliff", "sky"]),
    positionName: z.string().min(1),
    source: z.enum(["neighbor", "tree", "galaxy", "wonder"]),
    sourceHint: z.string().min(1),
    neighborId: IdSchema.nullable().describe(
      "References neighbors.neighbors[].id for neighbor keepsakes only.",
    ),
    preview: ImageRefSchema.nullable(),
  }),
  item.extend({ kind: z.literal("roadUnlock") }),
  item.extend({ kind: z.literal("decalGroupUnlock") }),
  // 仅被正式数据引用、未纳入本站正式收录范围的物品。
  z.strictObject({
    kind: z.literal("reference"),
    id: IdSchema,
    name: z.string().min(1),
    description: NullableTextSchema,
    image: ImageRefSchema.nullable(),
  }),
]);

export const CollectionMemberKindSchema = z.enum([
  "furniture",
  "clothing",
  "creature",
  "plant",
  "dish",
]);
export const FlowerBreedingRecipeSchema = z.strictObject({
  parentItemIds: z.tuple([IdSchema, IdSchema]),
  productItemId: IdSchema,
});
export const CollectionSchema = z.strictObject({
  ...listed,
  completionRewards: RewardSchema.array(),
  memberKind: CollectionMemberKindSchema,
  memberIds: IdSchema.array().nullable(),
  flowerBreeding: FlowerBreedingRecipeSchema.array().min(1).nullable(),
  acquisitionHints: acquisitionHints.optional(),
});

export type Rarity = z.infer<typeof RaritySchema>;
export type BodyType = z.infer<typeof BodyTypeSchema>;
export type Drop = z.infer<typeof DropSchema>;
export type DishEffect = z.infer<typeof DishEffectSchema>;
export type Item = z.infer<typeof ItemSchema>;
export type ItemKind = Item["kind"];
export type ItemOf<K extends ItemKind> = Extract<Item, { kind: K }>;
export type ListedItem = Exclude<Item, { kind: "reference" }>;
export type Collection = z.infer<typeof CollectionSchema>;
export type FlowerBreedingRecipe = z.infer<typeof FlowerBreedingRecipeSchema>;
export type CollectionMemberKind = z.infer<typeof CollectionMemberKindSchema>;

export const isListedItem = (item: Item): item is ListedItem => item.kind !== "reference";

export function hasCatalogItemDetail(item: Item) {
  return (
    isListedItem(item) &&
    item.kind !== "inspoCard" &&
    item.kind !== "cookingRecipeItem" &&
    item.kind !== "appearanceUnlockCard" &&
    item.kind !== "neighborHouseBlueprint"
  );
}

export function flowerSeriesRecipes(
  recipes: FlowerBreedingRecipe[] | null,
  flowerIds: ReadonlySet<number>,
) {
  return (
    recipes?.filter(
      ({ parentItemIds, productItemId }) =>
        flowerIds.has(productItemId) && parentItemIds.every((id) => flowerIds.has(id)),
    ) ?? []
  );
}
