import { z } from "zod";
import { IdSchema } from "@loomix/schema/common";
import { CatchActivitySchema, CatchOutcomeSchema } from "@loomix/schema/catalog";
import { AssetJsonSourceSchema, TableFieldSourceSchema } from "../../evidence/domain-schema.ts";

// 策略和附加条件按原行保存。相同物品可以有多条数量、权重不同的配置。
const entry = z.strictObject({
  policy: z.uint32().nullable(),
  itemId: IdSchema,
  quantity: z.uint32().nullable(),
  weight: z.uint32().nullable(),
  field6: z.uint32().nullable(),
  field7: z.uint32().nullable(),
  label: z.string().nullable(),
  trackerId: IdSchema.nullable(),
  tier: z.uint32().nullable(),
  field14: z.uint32().nullable(),
  limitCode: z.uint32().nullable(),
  source: TableFieldSourceSchema,
});
const pool = z.strictObject({ id: IdSchema, entries: entry.array().min(1) });
export type RandomPool = z.infer<typeof pool>;

const ecologyRule = z.strictObject({
  id: IdSchema,
  sourceType: z.string().min(1),
  action: z.string().min(1),
  entityType: z.string().min(1),
  condition: z.string().nullable(),
  weather: z.string().nullable(),
  field18: z.uint32().nullable(),
  field19: z.uint32().nullable(),
  field20: z.uint32().nullable(),
  season: z.string().nullable(),
  field22: z.uint32().nullable(),
  field23: z.string().nullable(),
  source: TableFieldSourceSchema,
});
const ecologyMapping = z.strictObject({
  ruleId: IdSchema,
  selectionId: IdSchema,
  selector: z.uint32().nullable(),
  source: TableFieldSourceSchema,
});

const reference = z.strictObject({ poolId: IdSchema, source: TableFieldSourceSchema });
const itemReference = reference.extend({ itemId: IdSchema });
const poolReference = z.discriminatedUnion("kind", [
  reference.extend({
    kind: z.literal("ecology"),
    selectionId: IdSchema,
    variant: z.uint32().nullable(),
    poolField: z.union([z.literal(2), z.literal(3)]),
  }),
  reference.extend({ kind: z.literal("cropPest"), configId: IdSchema }),
  reference.extend({
    kind: z.literal("starsea"),
    profileId: IdSchema,
    field1: z.uint32().nullable(),
    field2: z.uint32().nullable(),
    label: z.string().min(1),
  }),
  itemReference.extend({ kind: z.literal("felling"), gatherCount: IdSchema }),
  itemReference.extend({ kind: z.literal("mining"), gatherCount: IdSchema }),
  reference.extend({ kind: z.literal("digging"), ruleId: IdSchema }),
  itemReference.extend({ kind: z.literal("scene"), actionCode: IdSchema }),
  itemReference.extend({ kind: z.literal("randomBox") }),
  itemReference.extend({ kind: z.literal("choiceBox"), chooseCount: IdSchema }),
  reference.extend({
    kind: z.literal("hangout"),
    gameId: IdSchema,
    activity: CatchActivitySchema,
    outcome: CatchOutcomeSchema,
  }),
]);
export type PoolReference = z.infer<typeof poolReference>;

export const randomPoolRecordsSchema = z.strictObject({
  pools: pool.array(),
  items: z
    .strictObject({
      id: IdSchema,
      name: z.string().nullable(),
      source: TableFieldSourceSchema,
    })
    .array(),
  trackers: z
    .strictObject({
      id: IdSchema,
      condition: z.json(),
      source: AssetJsonSourceSchema,
    })
    .array(),
  ecology: z.strictObject({ rules: ecologyRule.array(), mappings: ecologyMapping.array() }),
  references: poolReference.array(),
  // 挖宝直接交付礼盒。只有玩家使用礼盒时才通过物品使用效果引用池。
  treasureGifts: z
    .strictObject({
      gameId: IdSchema,
      itemId: IdSchema,
      quantity: IdSchema,
      source: TableFieldSourceSchema,
    })
    .array(),
});
export type RandomPoolRecords = z.infer<typeof randomPoolRecordsSchema>;
