import { WEBSITE_SEARCH_INDEX_FILE, SearchIndexSchema } from "@loomix/schema/website-resources";
import { resourceUrl } from "@/features/resources/reader";
import { readTracedResourceJson, traceResource } from "@/features/monitoring/trace-resource";
import { prepareSearch, type SearchRows } from "./search";

const cache = new Map<string, Promise<SearchRows>>();

function parseSearchRows(input: unknown) {
  return prepareSearch(SearchIndexSchema.parse(input));
}

export function loadSearchRows(request: typeof fetch = fetch) {
  const url = resourceUrl(WEBSITE_SEARCH_INDEX_FILE);
  const cached = request === fetch ? cache.get(url) : undefined;
  if (cached) return cached;
  const pending = traceResource("search-index", async (trace) => {
    const response = await request(url);
    if (!response.ok) throw new Error(`无法加载搜索索引：${response.status}`);
    return parseSearchRows(await readTracedResourceJson(response, trace));
  }).catch((error: unknown) => {
    if (cache.get(url) === pending) cache.delete(url);
    throw error;
  });
  if (request === fetch) cache.set(url, pending);
  return pending;
}
