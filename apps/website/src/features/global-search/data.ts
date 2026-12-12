import { searchIndexFile, SearchIndexSchema } from "@loomix/schema/website-resources";
import { readResourceJson } from "@/features/resources/read-json";
import { currentResourceLocale } from "@/features/resources/views";
import { prepareSearch } from "./search";

export function loadSearchRows(request: typeof fetch = fetch) {
  return readResourceJson(
    {
      path: searchIndexFile(currentResourceLocale()),
      kind: "search-index",
      decode: (input) => prepareSearch(SearchIndexSchema.parse(input)),
      httpError: (status) => new Error(`无法加载搜索索引：${status}`),
    },
    request,
  );
}
