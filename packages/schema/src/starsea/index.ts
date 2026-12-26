import { z } from "zod";
import { ImageRefSchema } from "../assets/index.ts";
import { IdSchema, NullableTextSchema } from "../common/identity.ts";

const EncounterSchema = z.strictObject({
  neighborId: IdSchema,
  candidateIsletIds: IdSchema.array().nullable(),
});

const coordinate = z.number().min(0).max(1);
const point = z.strictObject({ x: coordinate, y: coordinate });
const RegionMapSchema = z.strictObject({
  background: ImageRefSchema,
  stationIcon: ImageRefSchema,
  gateIcon: ImageRefSchema,
  station: point,
  islets: point.extend({ id: IdSchema }).array(),
  gates: point.extend({ targetRegionId: IdSchema }).array(),
});

export const LockedHourSchema = z.union([z.literal(0), z.literal(12)]);
export const SpawnVariantSchema = z.enum(["regular", "night"]);
export const MineralGroupSchema = z.enum(["standard", "rare"]);
export const CreatureSpawnSchema = z.strictObject({
  tagId: IdSchema.clone(),
  variant: SpawnVariantSchema,
  candidates: z
    .strictObject({
      itemId: IdSchema.clone(),
      weights: z.tuple([IdSchema, IdSchema, IdSchema]),
      vignetteId: IdSchema.nullable(),
    })
    .array()
    .min(1),
});
export type CreatureSpawn = z.infer<typeof CreatureSpawnSchema>;
export type SpawnVariant = CreatureSpawn["variant"];

export const MineralSpawnSchema = z.strictObject({
  id: MineralGroupSchema,
  candidates: z.strictObject({ itemId: IdSchema.clone(), weight: IdSchema }).array().min(1),
});

const RegionSchema = z.strictObject({
  id: IdSchema,
  name: z.string().min(1),
  galaxyName: z.string().min(1),
  unlockTip: NullableTextSchema,
  map: RegionMapSchema.nullable(),
  stationImage: ImageRefSchema.nullable(),
  explorationIsletIds: IdSchema.array(),
  creatureSpawns: CreatureSpawnSchema.array(),
  encounters: EncounterSchema.array(),
});

const IsletSchema = z.strictObject({
  id: IdSchema,
  name: z.string().min(1),
  iconStyleId: IdSchema,
  lockedHour: LockedHourSchema,
  requiredDistinctVisits: z.number().int().positive().nullable(),
  levelWeights: z
    .array(z.number().int().nonnegative())
    .min(1)
    .max(4)
    .refine((weights) => weights.some(Boolean)),
  illustration: ImageRefSchema.nullable(),
  displayedCreatureIds: IdSchema.array().nullable(),
  displayedSpecialtyIds: IdSchema.array().nullable(),
});

const IconStyleSchema = z.strictObject({
  id: IdSchema,
  name: z.string().min(1),
  icon: ImageRefSchema.nullable(),
});

export const StarseaSchema = z.strictObject({
  regions: RegionSchema.array(),
  islets: IsletSchema.array(),
  iconStyles: IconStyleSchema.array(),
  mineralSpawns: MineralSpawnSchema.array(),
  flowerSpawns: z
    .strictObject({
      id: IdSchema.clone(),
      itemIds: z.tuple([IdSchema, IdSchema, IdSchema]),
    })
    .array(),
});

export type Starsea = z.infer<typeof StarseaSchema>;
export const parseStarsea = (input: unknown): Starsea => StarseaSchema.parse(input);
