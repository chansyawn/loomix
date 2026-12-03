import { readPage } from "@/features/resources/reader";
import { catalogTagSelection } from "@loomix/schema/website-views/omnidex/tags";

export async function loadCatalogIndex() {
  const { rows, tags } = await readPage("lists/catalog");
  return { rows, tags: catalogTagSelection(tags) };
}
