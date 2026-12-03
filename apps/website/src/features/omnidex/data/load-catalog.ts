import type { Catalog } from "@loomix/schema/catalog";
import type { createResourceReader } from "@/features/resources/reader";
import { readOmnidexDocuments } from "./load";
import { createCatalogIndex } from "./catalog";
import { CATALOG_TAG_FILTER_POLICY } from "./tag-filter-policy";

export async function loadCatalogIndex(
  read?: ReturnType<typeof createResourceReader>,
  catalogDocument?: Promise<Catalog>,
) {
  const { catalog, imageIndex, gameplayTags } = await readOmnidexDocuments(read, catalogDocument);
  return createCatalogIndex(catalog, imageIndex, gameplayTags, {
    tagPolicy: CATALOG_TAG_FILTER_POLICY,
  });
}
