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
// 只命名需要与其他玩法关联的客户端提示。提取时核对原文与文本键。
export const acquisitionHintIds = {
  shovel: 121,
  lucaTree: 127,
  felling: 130,
  mining: 137,
  mound: 140,
  collectionReward: 163,
  neighborEvent: 178,
  bondTasks: 181,
  neighborKeepsake: 192,
  wonderKeepsake: 195,
} as const;

const acquisitionHint = z.strictObject({
  sourceId: IdSchema.describe(
    "Acquisition hint ID shared across languages in this release. Different IDs may have the same label.",
  ),
  label: z
    .string()
    .regex(/\S/)
    .nullable()
    .describe("Localized hint or null when the source has no text."),
});
export type AcquisitionHint = z.infer<typeof acquisitionHint>;
const acquisitionHints = acquisitionHint
  .array()
  .min(1)
  .refine((hints) => new Set(hints.map(({ sourceId }) => sourceId)).size === hints.length)
  .nullable()
  .describe(
    "Hints for this entry only, in first occurrence order by sourceId. Null means no configured hint. Present on listed items and on furniture and clothing collections only. Hints alone do not establish availability or reward conditions.",
  );

export const RaritySchema = z.number().int().min(0).max(4);
export const AreaLoadSchema = z
  .number()
  .int()
  .nonnegative()
  .nullable()
  .describe(
    "Base area load of this placed or growing entity. Null means no matching configuration. For plants this field applies only to growth stages.",
  );
export const CropMarketRangeSchema = z
  .strictObject({ min: IdSchema, max: IdSchema })
  .refine(({ min, max }) => min <= max, "Invalid crop market price range")
  .describe(
    "Theoretical buyback price range for this crop variant, in the same currency as its regular sell price at Glenn’s Goods. Omitted when no range is configured. It does not indicate current availability.",
  );
export type CropMarketRange = z.infer<typeof CropMarketRangeSchema>;
export const BodyTypeSchema = z.enum(["small", "medium", "big"]);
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
    itemId: IdSchema.describe(
      "Possible reward. References the item or card itself in catalog.items[].id.",
    ),
    weight: IdSchema.describe("Relative selection weight within this box."),
  })
    .array()
    .min(1),
  sources: giftBoxSource
    .array()
    .describe(
      "Extra ways to obtain this box. Item IDs identify the gift sent by a visitor or the box containing this one. See catalog.purchaseOffers for confirmed prices and catalog.hangoutGames for minigame rewards.",
    ),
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
    fruitItemId: IdSchema.nullable().describe(
      "Item produced through the tree's fruit slot, including bamboo shoots. References catalog.items[].id. Null means no configured fruit. Quantity and chances are unknown. See catalog.gathering for chopping rewards.",
    ),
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
// 配方整体的玩家资料入口。单个组合可能来自投稿，不能据此推断独立实测次数。
export const flowerBreedingReferences = [
  { name: "Gamerch", url: "https://gamerch.com/petitplanet/1038775" },
  { name: "ぷちぷら図鑑", url: "https://ram1x7.github.io/petitplalist/guide/flower-breeding/" },
] as const;

export const FlowerBreedingRecipeSchema = z.strictObject({
  parentItemIds: z
    .tuple([IdSchema, IdSchema])
    .describe(
      "Two harvested flower IDs in catalog.items[].id, stored in ascending ID order. Parent order has no effect. Equal IDs still require two plants.",
    ),
  productItemId: IdSchema.describe(
    "Possible offspring color, identified by its harvested flower in catalog.items[].id.",
  ),
});
export const CollectionSchema = z.strictObject({
  ...listed,
  completionRewards: RewardSchema.array(),
  memberKind: CollectionMemberKindSchema,
  memberIds: IdSchema.array().nullable(),
  flowerBreeding: FlowerBreedingRecipeSchema.array()
    .min(1)
    .nullable()
    .describe(
      "Possible combinations reported by players. Success rates are unknown. Null or an unlisted pair gives no evidence about whether breeding is possible.",
    ),
  acquisitionHints: acquisitionHints.optional(),
});

export type Rarity = z.infer<typeof RaritySchema>;
export type BodyType = z.infer<typeof BodyTypeSchema>;
export type DishEffect = z.infer<typeof DishEffectSchema>;
export type Item = z.infer<typeof ItemSchema>;
export type ItemKind = Item["kind"];
export type ItemOf<K extends ItemKind> = Extract<Item, { kind: K }>;
export type ListedItem = Exclude<Item, { kind: "reference" }>;
export type Collection = z.infer<typeof CollectionSchema>;
export type FlowerBreedingRecipe = z.infer<typeof FlowerBreedingRecipeSchema>;
export type CollectionMemberKind = z.infer<typeof CollectionMemberKindSchema>;

export const isListedItem = (item: Item): item is ListedItem => item.kind !== "reference";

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
