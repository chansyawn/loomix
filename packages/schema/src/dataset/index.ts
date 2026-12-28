import { ConceptIconsSchema, ImageRefSchema } from "../assets/index.ts";
import { IdSchema } from "../common/identity.ts";
import { z } from "zod";
import { GameplayTagsSchema } from "../gameplay-tags/index.ts";
import { LifeGuideSchema } from "../life-guide/index.ts";
import { CatalogSchema } from "../catalog/index.ts";
import { NeighborsSchema } from "../neighbors/index.ts";
import { ThemeSeasonSchema } from "../seasons/index.ts";
import { StarseaSchema } from "../starsea/index.ts";
import { VignettesSchema } from "../vignettes/index.ts";
import { FertilizerBlendSchema, emptyFertilizerBlend } from "../fertilizer-blend/index.ts";
import { HairDyeingSchema, emptyHairDyeing } from "../hair-dyeing/index.ts";
import { ContextSchema, SourceSchema, assertValid } from "../common/identity.ts";
import { validateDataset } from "./validate.ts";

export { validateDataset } from "./validate.ts";
const pattern = z.strictObject({
  id: IdSchema,
  name: z.string().min(1),
  image: ImageRefSchema.nullable(),
});
const selectable = pattern.extend({ unlockItemId: IdSchema.nullable() });
export const ConstructionSchema = z.strictObject({
  areaLoad: z.strictObject({ defaultLimit: z.number().int().positive() }).nullable(),
  roads: selectable.array(),
  decalGroups: selectable.array(),
  decals: pattern.extend({ groupId: IdSchema }).array(),
});
export const DatasetSchema = z.strictObject({
  construction: ConstructionSchema,
  context: ContextSchema,
  conceptIcons: ConceptIconsSchema.optional(),
  source: SourceSchema,
  gameplayTags: GameplayTagsSchema,
  catalog: CatalogSchema,
  lifeGuide: LifeGuideSchema,
  neighbors: NeighborsSchema,
  themeSeasons: ThemeSeasonSchema.array(),
  starsea: StarseaSchema,
  vignettes: VignettesSchema,
  hairDyeing: HairDyeingSchema,
  fertilizerBlend: FertilizerBlendSchema,
});
export type Dataset = z.infer<typeof DatasetSchema>;
export function emptyDataset(context: Dataset["context"], source: Dataset["source"]): Dataset {
  return {
    context: { ...context },
    source: { ...source },
    gameplayTags: { tags: [] },
    construction: { areaLoad: null, roads: [], decalGroups: [], decals: [] },
    themeSeasons: [],
    lifeGuide: { categories: [], pages: [] },
    catalog: {
      rewardDisplays: [],
      categoryRewards: [],
      items: [],
      collections: [],
      inspoBoxes: [],
      hangoutGames: [],
      gathering: [],
      shops: [],
      purchaseOffers: [],
      sellPrices: [],
      cookingMastery: [],
    },
    neighbors: { commonUnlocks: [], neighbors: [] },
    starsea: { regions: [], islets: [], iconStyles: [], flowerSpawns: [] },
    vignettes: { templates: [], fallbackItems: [] },
    hairDyeing: emptyHairDyeing(),
    fertilizerBlend: emptyFertilizerBlend(),
  };
}
export const parseDataset = (input: unknown): Dataset => {
  const dataset = DatasetSchema.parse(input);
  assertValid(validateDataset(dataset));
  return dataset;
};
