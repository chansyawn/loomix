import { SearchIndexSchema } from "@loomix/schema/website-resources";
import { createResourceReader } from "@/features/resources/reader";
import { prepareSearch, type SearchRows } from "./search";

const cache = new Map<string, Promise<SearchRows>>();
export function loadSearchRows(request: typeof fetch = fetch) {
  return createResourceReader(request)(
    "search-index",
    (input) => prepareSearch(SearchIndexSchema.parse(input)),
    cache,
  );
}
