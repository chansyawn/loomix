import { createGameplayTagIndex, parseGameplayTags } from "@loomix/schema/gameplay-tags";
import { parseCatalog } from "@loomix/schema/catalog";
import { parseImageIndex } from "@loomix/schema/assets";
import { createResourceReader } from "@/features/resources/reader.ts";
import { createOmnidexIndexes } from "./indexes";

export async function readOmnidexDocuments(
  load = createResourceReader(),
  catalogDocument = load("catalog", parseCatalog),
) {
  const [catalog, imageIndex, gameplayTags] = await Promise.all([
    catalogDocument,
    load("image-index", parseImageIndex),
    load("gameplay-tags", parseGameplayTags),
  ]);
  return { catalog, imageIndex, gameplayTags };
}

export async function loadOmnidexIndexes() {
  const { catalog, imageIndex, gameplayTags } = await readOmnidexDocuments();
  return createOmnidexIndexes(catalog, imageIndex, createGameplayTagIndex(gameplayTags.tags));
}
