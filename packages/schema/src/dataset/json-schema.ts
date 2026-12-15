import { z } from "zod";
import { DatasetSchema, type Dataset } from "./index.ts";

export const datasetSections = {
  context: "Dataset identity, format version and language.",
  source: "Game version and source revisions.",
  catalog: "Items, collections, card sets, shops, purchase offers and sell prices.",
  gameplayTags: "Gameplay tags and their hierarchy.",
  construction: "Roads, decal groups and individual decals.",
  neighbors: "Neighbor profiles and unlock conditions.",
  starsea: "Regions, islets and map icon styles.",
  vignettes: "Vignette templates and fallback items.",
  hairDyeing: "Hair dye colors and formulas.",
  fertilizerBlend: "Fertilizer ingredients, effects and level thresholds.",
  conceptIcons: "Optional icon references for game concepts.",
} satisfies Record<keyof Dataset, string>;

export function datasetJsonSchema() {
  const metadata = z.registry<{ description: string }>();
  for (const key of Object.keys(datasetSections) as (keyof Dataset)[])
    metadata.add(DatasetSchema.shape[key], { description: datasetSections[key] });
  return z.toJSONSchema(DatasetSchema, { target: "draft-2020-12", io: "input", metadata });
}
