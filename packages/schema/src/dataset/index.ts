import { z } from "zod";
import { ConceptIconsSchema, emptyConceptIcons } from "../assets/index.ts";
import { GameplayTagsSchema } from "../gameplay-tags/index.ts";
import { CatalogSchema } from "../catalog/index.ts";
import { NeighborsSchema } from "../neighbors/index.ts";
import { StarseaSchema } from "../starsea/index.ts";
import { VignettesSchema } from "../vignettes/index.ts";
import { HairDyeingSchema, emptyHairDyeing } from "../hair-dyeing/index.ts";
import { ContextSchema, SourceSchema, assertValid } from "../common/identity.ts";
import { validateDataset } from "./validate.ts";

export { validateDataset } from "./validate.ts";
export const DatasetSchema = z.strictObject({
  context: ContextSchema,
  source: SourceSchema,
  gameplayTags: GameplayTagsSchema,
  catalog: CatalogSchema,
  neighbors: NeighborsSchema,
  starsea: StarseaSchema,
  vignettes: VignettesSchema,
  hairDyeing: HairDyeingSchema,
  conceptIcons: ConceptIconsSchema,
});
export type Dataset = z.infer<typeof DatasetSchema>;
export function emptyDataset(context: Dataset["context"], source: Dataset["source"]): Dataset {
  return {
    context: { ...context },
    source: { ...source },
    gameplayTags: { tags: [] },
    catalog: { items: [], collections: [], inspoBoxes: [], shops: [], purchaseOffers: [] },
    neighbors: { commonUnlocks: [], neighbors: [] },
    starsea: { regions: [], islets: [], iconStyles: [] },
    vignettes: { templates: [], fallbackItems: [] },
    hairDyeing: emptyHairDyeing(),
    conceptIcons: emptyConceptIcons(),
  };
}
export const parseDataset = (input: unknown): Dataset => {
  const dataset = DatasetSchema.parse(input);
  assertValid(validateDataset(dataset));
  return dataset;
};
