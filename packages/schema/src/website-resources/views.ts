import { z } from "zod";
import { hasCatalogItemDetail } from "./catalog-detail.ts";
import { VignetteSchema } from "../vignettes/index.ts";
import { FlowerCostsSchema } from "../hair-dyeing/index.ts";
import {
  AbilitySchema,
  CommonUnlockSchema,
  NeighborRewardEventSchema,
} from "../neighbors/index.ts";
import { GuideViewSchema } from "./life-guide.ts";
import {
  AreaLoadSchema,
  CatchActivitySchema,
  CatchOutcomeSchema,
  CookingMasterySchema,
  CropMarketRangeSchema,
  DiggingTriggerSchema,
  PlantCultivationSchema,
  RaritySchema,
  SellPriceSchema,
  ShopIdSchema,
} from "../catalog/index.ts";
import type { ShopId } from "../catalog/index.ts";
import type { Dataset } from "../dataset/index.ts";
import { LockedHourSchema, SpawnVariantSchema } from "../starsea/index.ts";
import { ContextSchema, HashSchema, IdSchema, translatedLocales } from "../common/identity.ts";
import type { ImageIndex } from "../assets/index.ts";
import { SeasonCalendarSchema, SeasonInvitationSchema } from "../seasons/index.ts";
import {
  cardReferenceSchema,
  IngredientTagGroupSchema,
  omnidexTabPaths,
  omnidexTabSchemas,
} from "./omnidex-tabs.ts";

export const WEBSITE_RESOURCE_FORMAT_VERSION = 103;
export const seasonGroupKinds = [
  "creature",
  "furniture",
  "clothing",
  "lucaFruit",
  "utilityItem",
  "toolSkin",
] as const;
export const translatedWebsiteLocales = translatedLocales;
export const TranslatedWebsiteLocaleSchema = z.enum(translatedWebsiteLocales);
export type TranslatedWebsiteLocale = (typeof translatedWebsiteLocales)[number];
export const websiteViewLocales = ContextSchema.shape.locale.options;
export type WebsiteViewLocale = (typeof websiteViewLocales)[number];
export const WebsiteViewLocaleSchema = ContextSchema.shape.locale;
export const WebsiteResourceFormatVersionSchema = z.literal(WEBSITE_RESOURCE_FORMAT_VERSION);
export const WEBSITE_IMAGE_INVENTORY_FILE = "image-inventory.json";
export const WEBSITE_VIDEO_INVENTORY_FILE = "video-inventory.json";
export const detailKinds = ["omnidex", "neighbors", "islets", "vignettes"] as const;
export type DetailKind = (typeof detailKinds)[number];
export const clothingViewPaths = {
  items: "clothing/items",
  outfits: "clothing/outfits",
  appearances: "clothing/appearances",
  neighborOutfit: "clothing/neighbor-outfits",
  toolSkins: "clothing/tool-skins",
} as const;
export const shopSlugs = {
  glennsGoods: "glenns-goods",
  loomixMart: "loomix-mart",
  neighborWardrobe: "neighbor-wardrobe",
  galacticBazaar: "galactic-bazaar",
  giftarium: "giftarium",
} as const satisfies Record<ShopId, string>;

export const staticViewPaths = [
  "home/birthdays",
  "market/crops",
  "seasons/index",
  "omnidex/rewards",
  "omnidex/index",
  "furniture/index",
  "creatures/index",
  "miscellaneous/index",
  "construction/index",
  "neighbors/index",
  "starsea/index",
  "vignettes/index",
  "handbook/activities",
  "handbook/guide",
  ...Object.values(clothingViewPaths),
  ...omnidexTabPaths,
  ...Object.values(shopSlugs).map((slug) => `shops/${slug}` as const),
  "flowers/index",
  "hair-dyeing/index",
  "fertilizer/index",
] as const;
type DetailViewPath = `${DetailKind}/details/${number}`;
export type ViewPath = (typeof staticViewPaths)[number] | DetailViewPath;
const staticPaths = new Set<string>(staticViewPaths);
const detailPath = new RegExp(`^(${detailKinds.join("|")})/details/([1-9]\\d*)$`);

export function detailId(value: string): number | null {
  const id = Number(value);
  return /^[1-9]\d*$/.test(value) && Number.isSafeInteger(id) ? id : null;
}

export function isDetailViewPath(value: string): value is DetailViewPath {
  const id = detailPath.exec(value)?.[2];
  return id !== undefined && detailId(id) !== null;
}

export function isViewPath(value: string): value is ViewPath {
  return staticPaths.has(value) || isDetailViewPath(value);
}

export function viewFile(locale: WebsiteViewLocale, view: ViewPath): string {
  return `${locale}/${view}.json`;
}

export function isViewFile(file: string): boolean {
  const match = /^([^/]+)\/(.+)\.json$/.exec(file);
  return (
    match !== null && WebsiteViewLocaleSchema.safeParse(match[1]).success && isViewPath(match[2]!)
  );
}

export function websiteViewPaths(dataset: Dataset): ViewPath[] {
  const { catalog, neighbors, starsea, vignettes } = dataset;
  return [
    ...staticViewPaths,
    ...catalog.items.filter(hasCatalogItemDetail).map(({ id }) => `omnidex/details/${id}` as const),
    ...catalog.collections.map(({ id }) => `omnidex/details/${id}` as const),
    ...neighbors.neighbors.map(({ id }) => `neighbors/details/${id}` as const),
    ...starsea.islets.map(({ id }) => `islets/details/${id}` as const),
    ...vignettes.templates.map(({ id }) => `vignettes/details/${id}` as const),
  ];
}

const image = z.strictObject({ sha256: HashSchema, width: IdSchema, height: IdSchema });
export const WebsiteImageInventorySchema = image.extend({ bytes: IdSchema }).array();
const list = z.custom<unknown[]>(Array.isArray);
const map = z.instanceof(Map);
const counts = z.record(z.string(), z.number().int().nonnegative());
const detailRecord = z.object({ id: IdSchema });
const namedRecord = detailRecord.extend({ name: z.string() });
const detailEntry = namedRecord.extend({ category: z.string() });
const marketCrop = namedRecord.extend({
  image: z.string().nullable(),
  range: CropMarketRangeSchema.optional(),
  regular: z
    .strictObject({
      amount: IdSchema,
      currency: z.strictObject({ name: z.string(), image: z.string().nullable() }),
    })
    .optional(),
});
export type MarketCrop = z.infer<typeof marketCrop>;
const probability = z.number().positive().max(1);
// 只校验同一组完整候选。反向来源中的占比可能来自多个不同的池。
function isCompleteDistribution(values: number[]) {
  const total = values.reduce((sum, value) => sum + value, 0);
  return Math.abs(total - 1) <= values.length * Number.EPSILON;
}

function completeRewardChances(rewards: { probability: number | null }[]) {
  return isCompleteDistribution(rewards.map((reward) => reward.probability ?? 0));
}

const spawnSummary = z.object({
  categories: namedRecord.array().min(1),
});
const spawnShares = z.object({
  shares: z.tuple([probability, probability, probability]),
  vignette: namedRecord.nullable(),
});
const regionalCreature = namedRecord.extend({
  image: z.string().nullable(),
  category: namedRecord,
  variant: SpawnVariantSchema.nullable(),
});
const creatureSpawnSource = z.object({
  region: namedRecord,
  category: namedRecord,
  categoryIsletCount: z.number().int().nonnegative(),
  weights: spawnShares.extend({ variant: SpawnVariantSchema.nullable() }).array().min(1).max(2),
});
const isletItem = namedRecord.extend({
  group: z.object({ id: IdSchema, label: z.string().min(1) }),
});
const isletCreature = isletItem
  .extend({
    listed: z.boolean(),
    sources: z
      .object({ regionId: IdSchema, shares: spawnShares.shape.shares })
      .array()
      .refine(
        (sources) => new Set(sources.map(({ regionId }) => regionId)).size === sources.length,
        "同一生物在每个探索区域只能有一份刷新概率",
      ),
  })
  .refine(({ listed, sources }) => listed || sources.length > 0, "区域生物缺少刷新来源");

function completeIsletSpawns(creatures: z.infer<typeof isletCreature>[]) {
  const groups = new Map<string, number[][]>();
  for (const { sources, group } of creatures) {
    for (const { regionId, shares } of sources) {
      const key = `${regionId}:${group.id}`;
      const rows = groups.get(key) ?? [];
      rows.push(shares);
      groups.set(key, rows);
    }
  }
  for (const rows of groups.values()) {
    if (!rows[0]!.every((_, tier) => isCompleteDistribution(rows.map((row) => row[tier]!))))
      return false;
  }
  return true;
}

const giftBoxRelation = namedRecord.extend({ probability });
const sourceGiftBoxes = giftBoxRelation.array().min(1).optional();
const giftBox = z.object({
  rewards: giftBoxRelation
    .extend({ quantity: IdSchema })
    .array()
    .min(1)
    .refine(completeRewardChances, "同一礼盒的直接奖励概率之和应为 1"),
  sources: list,
});
const activities = CatchActivitySchema.array().min(1);
const hangoutReward = namedRecord.extend({
  image: z.string().nullable(),
  rarity: RaritySchema.nullable(),
  quantity: IdSchema,
  probability,
});
const gatheringReward = hangoutReward.extend({
  probability: probability.nullable(),
  aliases: z.string().array().optional(),
  card: cardReferenceSchema.optional(),
});
const gatheringTarget = z.strictObject({
  id: IdSchema,
  name: z.string().min(1),
  image: z.string().nullable(),
  gatherCount: IdSchema,
});
// 物品反查只带当前产物，仍需保留可能影响整个奖池的条件。
const miningTarget = gatheringTarget.extend({
  activity: z.literal("mining"),
  hasSpecialDrops: z.literal(true).optional(),
});
const fellingTarget = gatheringTarget.extend({
  activity: z.literal("felling"),
  dailyCardLimit: IdSchema.optional(),
});
const diggingRule = z.strictObject({
  id: IdSchema,
  activity: z.literal("digging"),
  trigger: DiggingTriggerSchema,
});
function hasDropCondition(
  group: z.infer<typeof miningTarget | typeof fellingTarget | typeof diggingRule>,
) {
  if (group.activity === "mining") return group.hasSpecialDrops;
  return group.activity === "felling" && group.dailyCardLimit !== undefined;
}
const rewardList = { rewards: gatheringReward.array().min(1) };
const gatheringGroup = z
  .discriminatedUnion("activity", [
    miningTarget.extend(rewardList),
    fellingTarget.extend(rewardList),
    diggingRule.extend(rewardList),
  ])
  .refine(
    (group) =>
      (!hasDropCondition(group) &&
        group.rewards.every(({ probability }) => probability === null)) ||
      (group.rewards.every(({ probability }) => probability !== null) &&
        completeRewardChances(group.rewards)),
    "采集概率应整组留空或合计为 1，带掉落条件时必须提供概率",
  );
const outcome = { quantity: IdSchema, probability: probability.nullable() };
const gatheringSource = z
  .discriminatedUnion("activity", [
    miningTarget.extend(outcome),
    fellingTarget.extend(outcome),
    diggingRule.extend(outcome),
  ])
  .refine((source) => !hasDropCondition(source) || source.probability !== null);
const gatheringSources = gatheringSource.array().min(1).optional();
export type GatheringGroup = z.infer<typeof gatheringGroup>;
export type GatheringSource = z.infer<typeof gatheringSource>;
const matchRewards = hangoutReward
  .array()
  .min(1)
  .refine(completeRewardChances, "同一比赛结果的奖励概率之和应为 1");
const hangoutRewards = z.strictObject({
  matches: z
    .strictObject({
      activities,
      win: matchRewards,
      draw: matchRewards,
      lose: matchRewards,
      uniformMaterialChance: probability.nullable(),
    })
    .refine(
      ({ lose, uniformMaterialChance }) =>
        uniformMaterialChance === null ||
        (lose.length > 1 && lose.every((reward) => reward.probability === uniformMaterialChance)),
      "合并的材料概率与奖励不符",
    )
    .array(),
  treasure: hangoutReward
    .refine((reward) => reward.probability === 1, "挖宝直接给予礼盒")
    .nullable(),
});
const hangoutSource = z.discriminatedUnion("outcome", [
  z.strictObject({ outcome: CatchOutcomeSchema, activities, quantity: IdSchema, probability }),
  z.strictObject({ outcome: z.literal("participate"), quantity: IdSchema }),
]);
export type HangoutRewards = z.infer<typeof hangoutRewards>;
export type HangoutSource = z.infer<typeof hangoutSource>;
const activitiesView = z.strictObject({
  gathering: gatheringGroup.array(),
  hangouts: hangoutRewards,
  abilities: z
    .strictObject({
      id: IdSchema,
      name: z.string().min(1),
      aliases: z.string().array().optional(),
      avatar: z.string().nullable(),
      abilities: AbilitySchema.array().min(1),
    })
    .array(),
});
export type ActivitiesView = z.infer<typeof activitiesView>;
const priceRange = z.strictObject({ min: IdSchema, max: IdSchema });
const dishPriceRange = priceRange
  .extend({
    slots: priceRange.array().min(1),
    masteryBonuses: CookingMasterySchema.shape.saleBonusBasisPoints.array().min(1),
    partial: z.boolean(),
  })
  .refine(
    ({ min, max, slots, masteryBonuses }) =>
      min <= max &&
      slots.every((slot) => slot.min <= slot.max) &&
      masteryBonuses.slice(1).every((bonus) => bonus !== null),
    "菜肴售价范围或熟练度加成无效",
  );
export type DishPriceRange = z.infer<typeof dishPriceRange>;
const sellDisplayPrice = z.union([
  SellPriceSchema.shape.price,
  z.strictObject({ kind: z.literal("ingredients"), range: dishPriceRange }),
]);
const sellQuote = z.object({ price: sellDisplayPrice });
const ingredientPrices = z
  .strictObject({
    shop: z.strictObject({ id: ShopIdSchema, name: z.string() }),
    currencies: z.array(z.strictObject({ name: z.string(), image: z.string().nullable() })).min(1),
    byItem: z.record(
      z.string().refine((id) => detailId(id) !== null),
      z.strictObject({
        currencyIndex: z.number().int().nonnegative(),
        price: sellDisplayPrice,
      }),
    ),
  })
  .refine(
    ({ currencies, byItem }) =>
      Object.values(byItem).every(({ currencyIndex }) => currencyIndex < currencies.length),
    "食材出售报价引用了未知货币",
  );

function distinctTags(tags: { id: number; name: string }[]) {
  return (
    new Set(tags.map((tag) => tag.id)).size === tags.length &&
    new Set(tags.map((tag) => tag.name)).size === tags.length
  );
}

const detailSchemas = {
  omnidex: detailRecord.extend({
    entry: detailEntry.extend({
      crop: z.literal(true).optional(),
      marketPriceRange: CropMarketRangeSchema.optional(),
    }),
    areaLoad: z
      .strictObject({
        value: AreaLoadSchema.unwrap(),
        defaultLimit: z.number().int().positive().optional(),
      })
      .optional(),
    model: z
      .object({
        category: z.string(),
        detail: z.object({
          kind: z.string().optional(),
          cultivation: PlantCultivationSchema.nullable().optional(),
        }),
        memberRelations: z.object({
          groups: z.array(z.object({ id: z.string(), title: z.string(), items: list })),
          counterparts: list,
          sourceSeeds: list,
        }),
      })
      .refine(
        ({ category, detail }) =>
          category !== "plants" || detail.kind === "series" || detail.cultivation !== undefined,
        "单品植物详情缺少种植类型",
      ),
    overview: z.object({
      memberships: list,
      otherTags: namedRecord
        .extend({ filterable: z.literal(true) })
        .array()
        .refine(distinctTags, "其他标签重复或名称无法区分"),
      ingredientTags: namedRecord
        .extend({ group: IngredientTagGroupSchema })
        .array()
        .refine(distinctTags, "食材标签重复或名称无法区分"),
    }),
    uses: z.object({ crafting: list, cooking: list, vignette: list }).optional(),
    itemRelations: z
      .object({
        vignettes: list.optional(),
        creatureSpawns: creatureSpawnSource.array().min(1).optional(),
        giftBox: giftBox.optional(),
        sourceGiftBoxes,
        felling: gatheringGroup.refine((group) => group.activity === "felling").optional(),
        gatheringSources,
        hangoutSources: hangoutSource.array().min(1).optional(),
      })
      .optional(),
    cardDetails: z.record(z.string(), z.object({ sourceGiftBoxes, gatheringSources })).optional(),
    rewards: z
      .object({
        exclusive: z
          .union([
            z.object({ kind: z.literal("clothing"), minBondLevel: IdSchema }),
            z.object({ kind: z.enum(["set", "furniture", "recipe"]) }),
          ])
          .array()
          .optional(),
      })
      .optional(),
    sell: sellQuote.array().optional(),
    ingredientPrices: ingredientPrices.optional(),
  }),
  neighbors: detailRecord.extend({
    neighbor: namedRecord.extend({
      bondLevels: z
        .object({
          level: IdSchema,
          eventKinds: NeighborRewardEventSchema.shape.kind.array(),
          unlocks: z
            .discriminatedUnion("personal", [
              CommonUnlockSchema.extend({
                personal: z.literal(false),
                additionalRequirement: z.null(),
              }),
              AbilitySchema.extend({ personal: z.literal(true) }),
            ])
            .array(),
        })
        .array(),
      stories: list,
    }),
    rewards: z.object({
      keepsakes: list,
      exclusive: z
        .object({
          clothing: list,
          titles: list,
          furniture: z
            .object({
              eventHintId: IdSchema.optional(),
              members: z.object({ cards: z.object({ inEventPool: z.boolean() }).array() }).array(),
            })
            .nullable(),
        })
        .nullable(),
    }),
    islets: list,
    vignettes: list,
  }),
  islets: namedRecord
    .extend({
      illustrated: z.boolean(),
      lockedHour: LockedHourSchema,
      levelWeights: z.array(z.number().int().nonnegative()).max(4),
      levelFlowerIds: IdSchema.array().min(3).max(4).nullable(),
      regions: namedRecord.array(),
      explorationRegions: IdSchema.array(),
      creatures: isletCreature
        .array()
        .refine((items) => new Set(items.map(({ id }) => id)).size === items.length, "星屿生物重复")
        .refine(completeIsletSpawns, "同一区域同类生物每档刷新概率之和应为 1"),
      mining: z.boolean(),
      specialties: isletItem
        .extend({ explorationCount: z.number().int().nonnegative() })
        .array()
        .nullable(),
    })
    .refine(
      ({ creatures, explorationRegions, regions }) =>
        explorationRegions.every((id) => regions.some((region) => region.id === id)) &&
        creatures.every(({ sources }) =>
          sources.every(({ regionId }) => explorationRegions.includes(regionId)),
        ),
      "星屿生物的刷新来源必须属于该岛的探索区域",
    ),
  vignettes: namedRecord.extend({
    site: VignetteSchema.shape.site,
    requiresAdjacency: z.boolean(),
    requirements: z.object({ quantity: IdSchema, sizeLabel: z.string().nullable() }).array(),
    unassignedItemRules: list,
  }),
};
const clothing = z.object({
  items: list,
  outfits: list,
  appearances: list,
  neighborOutfit: list,
  toolSkins: list,
  viewCounts: counts,
});
const shop = z.object({
  currentShop: z
    .object({
      rowsByItemId: z.map(IdSchema, z.object({ sell: sellQuote.optional() })),
      purchaseCurrencies: map,
    })
    .nullable(),
  visibleShops: list,
});
const rewardCollections = namedRecord.extend({ rewards: list, members: list }).array();
const staticViewSchemas = {
  "home/birthdays": list,
  "market/crops": marketCrop.array(),
  "seasons/index": z.object({
    ordinaryCurrencies: list,
    seasons: namedRecord
      .extend({
        calendar: SeasonCalendarSchema.nullable(),
        limitedTitleIds: IdSchema.array(),
        entryQuest: z.string().nullable(),
        storyQuest: z.string().nullable(),
        postSeasonInvitation: SeasonInvitationSchema.nullable(),
        neighbors: namedRecord
          .extend({
            portrait: z.string().nullable(),
            keepsakes: list,
            hasCompanionGifts: z.boolean(),
          })
          .array(),
        region: namedRecord.extend({
          explorationCount: z.int().nonnegative(),
          encounterCount: z.int().nonnegative(),
        }),
        groups: z.array(
          z.object({ kind: z.enum(seasonGroupKinds), count: IdSchema, preview: list }),
        ),
        collections: rewardCollections,
        currency: namedRecord,
        endReturn: namedRecord.nullable(),
        passDescription: z.string(),
        dailyPassRewards: list,
        wonderPassRewards: list,
        volumes: namedRecord.extend({ chapters: list }).array(),
        milestones: list,
        wonderKeepsakes: list,
      })
      .array(),
  }),
  "omnidex/rewards": z.object({
    collections: rewardCollections,
    categories: list,
  }),
  "omnidex/index": z.object({
    rows: namedRecord.extend({ areaLoad: AreaLoadSchema.optional() }).array(),
    tags: z.object({ roots: list, ancestryByRecord: map }),
  }),
  "furniture/index": z.object({
    items: namedRecord.extend({ areaLoad: AreaLoadSchema }).array(),
    sets: list,
  }),
  "creatures/index": z.object({
    items: list,
    series: list,
  }),
  "miscellaneous/index": z.object({ items: list, utilities: list }),
  "construction/index": z.object({ roads: list, decalGroups: list, lucaFruits: list }),
  "neighbors/index": z.object({
    neighbors: list,
    galaxies: z
      .strictObject({ value: z.string().regex(/^[1-9]\d*$/), label: z.string().min(1) })
      .array(),
  }),
  "starsea/index": z.object({
    regions: namedRecord.extend({ regionalCreatures: regionalCreature.array() }).array(),
    islets: namedRecord
      .extend({
        lockedHour: LockedHourSchema,
        regions: namedRecord.extend({ resources: spawnSummary.nullable() }).array(),
      })
      .array(),
  }),
  "handbook/activities": activitiesView,
  "vignettes/index": list,
  "handbook/guide": GuideViewSchema,
  [clothingViewPaths.items]: clothing,
  [clothingViewPaths.outfits]: clothing,
  [clothingViewPaths.appearances]: clothing,
  [clothingViewPaths.neighborOutfit]: clothing,
  [clothingViewPaths.toolSkins]: clothing,
  ...omnidexTabSchemas,
  "shops/glenns-goods": shop,
  "shops/loomix-mart": shop,
  "shops/neighbor-wardrobe": shop,
  "shops/galactic-bazaar": shop,
  "shops/giftarium": shop,
  "flowers/index": list,
  "hair-dyeing/index": z.object({
    flowerCosts: FlowerCostsSchema,
    colors: list,
    colorLabels: map,
    flowersById: map,
    groupsByColors: map,
  }),
  "fertilizer/index": z.object({ blend: z.object({}), index: z.object({}), items: map }),
} satisfies Record<(typeof staticViewPaths)[number], z.ZodType>;
export const viewDocument = z.strictObject({
  formatVersion: WebsiteResourceFormatVersionSchema,
  locale: WebsiteViewLocaleSchema,
  viewPath: z.string().refine(isViewPath),
  images: image.array(),
  data: z.unknown(),
});
const assetPath = /^assets\/[a-f0-9]{64}\.webp$/;
type ImageFile = z.infer<typeof image>;

export function createImageTable() {
  return { images: [] as ImageFile[], imagePositions: new Map<string, number>() };
}

export function createViewEncoder(index: ImageIndex, locale: WebsiteViewLocale) {
  const byPath = new Map(
    index.images.map(({ file, sha256, width, height }) => [file, { sha256, width, height }]),
  );
  return (viewPath: ViewPath, value: unknown, table = createImageTable()) => {
    const { images, imagePositions } = table;
    const encoded = JSON.stringify(value, (_key, value: unknown) => {
      if (typeof value === "function") throw new Error(`网站资料包含函数：${viewPath}`);
      if (value instanceof Map) return { $map: [...value] };
      if (value instanceof Set) return { $set: [...value] };
      if (typeof value !== "string" || !assetPath.test(value)) return value;
      const info = byPath.get(value as `assets/${string}.webp`);
      if (!info) throw new Error(`网站资料引用了未生成的图片：${value}`);
      let index = imagePositions.get(value);
      if (index === undefined) {
        index = images.length;
        imagePositions.set(value, index);
        images.push(info);
      }
      return { $image: index };
    });
    const data: unknown = JSON.parse(encoded);
    return { formatVersion: WEBSITE_RESOURCE_FORMAT_VERSION, locale, viewPath, images, data };
  };
}

export function decodeView(input: unknown, locale: WebsiteViewLocale, viewPath: ViewPath) {
  const document = viewDocument.parse(input);
  if (document.viewPath !== viewPath || document.locale !== locale)
    throw new Error(`网站资料的路径或语言不符：${viewPath}`);
  if (new Set(document.images.map(({ sha256 }) => sha256)).size !== document.images.length)
    throw new Error(`网站资料的图片表存在重复记录：${viewPath}`);
  const usedImages = new Set<number>();
  const data = decodeViewData(document.data, viewPath, document.images, usedImages);
  if (usedImages.size !== document.images.length)
    throw new Error(`网站资料的图片表存在未引用记录：${viewPath}`);
  return { data, images: document.images };
}

export function decodeViewData(
  input: unknown,
  viewPath: ViewPath,
  images: ImageFile[],
  usedImages?: Set<number>,
) {
  function restore(value: unknown): unknown {
    if (Array.isArray(value)) return value.map(restore);
    if (!value || typeof value !== "object") return value;
    if ("$image" in value) {
      const position = value.$image;
      if (typeof position !== "number" || !Number.isInteger(position) || !images[position])
        throw new Error(`网站资料的图片引用无效：${viewPath}`);
      usedImages?.add(position);
      return `assets/${images[position].sha256}.webp`;
    }
    if ("$map" in value) {
      if (!Array.isArray(value.$map)) throw new Error(`网站资料的映射无效：${viewPath}`);
      return new Map<unknown, unknown>(
        value.$map.map((entry: unknown) => {
          if (!Array.isArray(entry) || entry.length !== 2)
            throw new Error(`网站资料的映射项无效：${viewPath}`);
          return [restore(entry[0]), restore(entry[1])];
        }),
      );
    }
    if ("$set" in value) {
      if (!Array.isArray(value.$set)) throw new Error(`网站资料的集合无效：${viewPath}`);
      return new Set<unknown>(value.$set.map(restore));
    }
    return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, restore(entry)]));
  }
  const data = restore(input);
  const path = detailPath.exec(viewPath);
  if (path) {
    const type = path[1] as DetailKind;
    const id = Number(path[2]);
    const entry = detailSchemas[type].parse(data);
    if (
      entry.id !== id ||
      ("entry" in entry && entry.entry.id !== id) ||
      ("neighbor" in entry && entry.neighbor.id !== id)
    )
      throw new Error(`网站详情的条目 ID 不符：${viewPath}`);
  } else {
    staticViewSchemas[viewPath as (typeof staticViewPaths)[number]].parse(data);
  }
  return data;
}
