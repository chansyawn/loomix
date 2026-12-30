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
  station: point.describe("Estimated position of the station."),
  islets: point.extend({ id: IdSchema }).array(),
  gates: point
    .extend({
      targetRegionId: IdSchema.describe(
        "Paired map in starsea.regions[].id. Availability and travel direction are unconfirmed.",
      ),
    })
    .array()
    .describe("Estimated gate positions."),
});

export const LockedHourSchema = z.union([z.literal(0), z.literal(12)]);
export const SpawnVariantSchema = z.enum(["regular", "night"]);
export const CreatureSpawnSchema = z.strictObject({
  tagId: IdSchema.describe("References gameplayTags.tags[].id."),
  variant: SpawnVariantSchema,
  candidates: z
    .strictObject({
      itemId: IdSchema.describe("References a creature in catalog.items[].id."),
      weights: z
        .tuple([IdSchema, IdSchema, IdSchema])
        .describe(
          "Relative weights for three resource tiers, in order. Normalize each tier over the entire pool. The mapping to landing levels is inferred.",
        ),
      vignetteId: IdSchema.nullable().describe(
        "References vignettes.templates[].id when the pool checks for a restored vignette. The effect of an unmet condition is unknown.",
      ),
    })
    .array()
    .min(1),
});
export type CreatureSpawn = z.infer<typeof CreatureSpawnSchema>;
export type SpawnVariant = CreatureSpawn["variant"];

const RegionSchema = z.strictObject({
  id: IdSchema,
  name: z.string().min(1),
  galaxyName: z.string().min(1),
  unlockTip: NullableTextSchema,
  map: RegionMapSchema.nullable().describe(
    "Icon centers normalized to the uncropped background. The origin is the top left, with x increasing rightward and y downward.",
  ),
  stationImage: ImageRefSchema.nullable(),
  explorationIsletIds: IdSchema.array(),
  creatureSpawns: CreatureSpawnSchema.array().describe(
    "Regional pools inferred from islet lists, creature records and collections. Use displayedCreatureIds for individual islets. The scene hour suggests which pool applies.",
  ),
  encounters: EncounterSchema.array(),
});

const IsletSchema = z.strictObject({
  id: IdSchema,
  name: z.string().min(1),
  iconStyleId: IdSchema,
  lockedHour: LockedHourSchema.describe(
    "Fixed hour in the enabled scene environment. 0 is night and 12 is day.",
  ),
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
  flowerSpawns: z
    .strictObject({
      id: IdSchema.describe("References a flower collection in catalog.collections[].id."),
      itemIds: z
        .tuple([IdSchema, IdSchema, IdSchema])
        .describe(
          "Harvested flower IDs in resource tier order. The fourth tier repeats the third. The mapping of colors to landing levels is inferred.",
        ),
    })
    .array(),
});

export type Starsea = z.infer<typeof StarseaSchema>;
export const parseStarsea = (input: unknown): Starsea => StarseaSchema.parse(input);
