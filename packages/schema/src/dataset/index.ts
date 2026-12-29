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
export { assertDatasetLocale, datasetFile } from "./localization.ts";
const pattern = z.strictObject({
  id: IdSchema,
  name: z.string().min(1),
  image: ImageRefSchema.nullable(),
});
const selectable = pattern.extend({
  unlockItemId: IdSchema.nullable().describe(
    "References the unlock item in catalog.items[].id. Null means no item is linked. Default availability is unknown in that case.",
  ),
});
export const ConstructionSchema = z.strictObject({
  areaLoad: z.strictObject({ defaultLimit: z.number().int().positive() }).nullable(),
  roads: selectable
    .array()
    .describe(
      "An unlinked road is included provisionally by matching its icon to a screenshot. The selection name was not visible. This does not establish a link to a similarly named item or whether crops can be planted on the road.",
    ),
  decalGroups: selectable
    .array()
    .describe(
      "An unlinked group was identified by its name in a screenshot. Groups have their own IDs, separate from item collections.",
    ),
  decals: pattern.extend({ groupId: IdSchema }).array(),
});
export const DatasetSchema = z.strictObject({
  construction: ConstructionSchema.describe(
    "Outdoor area load limit on the home planet, roads, decal groups and individual decals.",
  ),
  context: ContextSchema.describe("Dataset identity, format version and language."),
  conceptIcons: ConceptIconsSchema.optional().describe(
    "Optional icon references for game concepts.",
  ),
  source: SourceSchema.describe("Game version and source revisions."),
  gameplayTags: GameplayTagsSchema.describe(
    "Gameplay tags and their hierarchy. Items list direct tags only.",
  ),
  catalog: CatalogSchema.describe(
    "Items, gathering, gift box and neighbor minigame rewards, collections, card sets, shops, purchase offers, sell prices, cooking mastery bonuses, collection rewards and display-only prizes.",
  ),
  lifeGuide: LifeGuideSchema.describe(
    "Life Guide categories and ordered tutorial pages with keyboard and touch instructions and video references.",
  ),
  neighbors: NeighborsSchema.describe(
    "Neighbor profiles, keepsakes, exclusive rewards and unlock conditions.",
  ),
  themeSeasons: ThemeSeasonSchema.array().describe(
    "Seasonal events, regional schedules, participation requirements, stories, pass benefits and rewards.",
  ),
  starsea: StarseaSchema.describe(
    "Regions, islets, map icon styles, regional creature pools and flower colors.",
  ),
  vignettes: VignettesSchema.describe("Vignette templates and fallback items."),
  hairDyeing: HairDyeingSchema.describe("Hair dye colors and formulas."),
  fertilizerBlend: FertilizerBlendSchema.describe(
    "Fertilizer ingredients, effects and level thresholds.",
  ),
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
    neighbors: { commonUnlocks: [], rewardEvents: [], neighbors: [] },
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
