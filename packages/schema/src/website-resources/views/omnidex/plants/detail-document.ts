import { z } from "zod";
import { DropSchema, FlowerHybridizationRecipeSchema, GrowthSchema } from "@loomix/schema/catalog";
import { IdSchema as id } from "@loomix/schema/common";
import {
  categorizedEntry,
  entryLink,
  entryName,
  entrySummary,
  ingredientItem,
  ingredientUsage,
  inspoCardFace,
  sourceTrees,
  textList,
} from "../data/document-fields.ts";

const stage = entryLink.extend({ plantId: id.nullable() });
const [cropGrowth, stagedGrowth] = GrowthSchema.options;
const growth = z.discriminatedUnion("kind", [
  cropGrowth.extend({ stages: stage.array() }),
  stagedGrowth.extend({ stages: stage.array() }),
]);
const seed = entrySummary.extend({
  acquisitionHints: textList,
  plantIds: id.array(),
  growth,
});
const drop = DropSchema.extend({
  item: ingredientItem.nullable(),
  inspoCard: z.object({ face: inspoCardFace, product: entryName }).nullable(),
});
const summary = z.object({
  categories: z.string().array(),
  galaxies: z.string().array(),
  flowerColors: z.string().array(),
  harvestCounts: z.number().array(),
  seeds: seed.array(),
  growths: entryName.extend({ growth }).array(),
  drops: z.object({
    groups: z.object({ treeId: id, treeName: z.string(), entries: drop.array() }).array(),
  }),
});
const plant = categorizedEntry.extend({
  originGalaxy: textList,
  harvestCount: z.number().nullable(),
  flowerColors: textList,
  treeDrops: DropSchema.array().nullable(),
  summary,
});
const harvestablePlant = entrySummary.extend({
  stockCategory: z.enum(["作物株", "花株"]),
  harvest: plant,
});
export const flowerHybridizationSeries = entryName.extend({
  members: entryLink.array(),
  recipes: FlowerHybridizationRecipeSchema.array(),
});

export const plantDetail = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("item"),
    record: plant,
    matureForms: z.object({ key: z.string(), stage, seeds: seed.array() }).array(),
    seeds: entryLink.array(),
    stocks: harvestablePlant.array(),
    cooking: ingredientUsage.nullable(),
    sourceTrees,
    hybridization: flowerHybridizationSeries.array(),
  }),
  z.object({
    kind: z.literal("seed"),
    record: seed,
    items: plant.array(),
  }),
  z.object({
    kind: z.literal("series"),
    record: entrySummary.extend({
      seriesName: z.string().nullable(),
      plantIds: id.array().nullable(),
      flowerHybridization: FlowerHybridizationRecipeSchema.array().nullable(),
      summary,
    }),
    items: plant.array().nullable(),
    hybridization: flowerHybridizationSeries.array(),
  }),
  z.object({
    kind: z.literal("harvestablePlant"),
    record: harvestablePlant,
    seeds: entryLink.array(),
  }),
  z.object({
    kind: z.literal("growthStage"),
    record: entrySummary.extend({ stockCategory: z.literal("生长阶段") }),
    seeds: entryLink.array(),
  }),
]);
