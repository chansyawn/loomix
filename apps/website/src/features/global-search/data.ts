import { WEBSITE_SEARCH_INDEX_FILE, SearchIndexSchema } from "@loomix/schema/website-resources";
import { readResourceJson } from "@/features/resources/read-json";
import { prepareSearch } from "./search";

export function loadSearchRows(request: typeof fetch = fetch) {
  return readResourceJson(
    {
      path: WEBSITE_SEARCH_INDEX_FILE,
      kind: "search-index",
      decode: (input) => prepareSearch(SearchIndexSchema.parse(input)),
      httpError: (status) => new Error(`无法加载搜索索引：${status}`),
    },
    request,
  );
}
