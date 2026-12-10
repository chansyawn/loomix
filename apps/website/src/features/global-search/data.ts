import { documentPath, SearchIndexSchema } from "@loomix/schema/website-resources";
import { createResourceReader, resourceUrl } from "@/features/resources/reader";
import { websiteViews } from "@/features/resources/views";
import { prepareSearch, type SearchRows } from "./search";

const cache = new Map<string, Promise<SearchRows>>();

function parseSearchRows(input: unknown) {
  return prepareSearch(SearchIndexSchema.parse(input));
}

export function loadSearchRows(request: typeof fetch = fetch) {
  if (!websiteViews) return createResourceReader(request)("search-index", parseSearchRows, cache);
  const url = resourceUrl(documentPath("search-index", websiteViews.locale));
  const cached = request === fetch ? cache.get(url) : undefined;
  if (cached) return cached;
  const pending = request(url)
    .then(async (response) => {
      if (!response.ok) throw new Error(`无法加载搜索索引：${response.status}`);
      return parseSearchRows(await response.json());
    })
    .catch((error: unknown) => {
      if (cache.get(url) === pending) cache.delete(url);
      throw error;
    });
  if (request === fetch) cache.set(url, pending);
  return pending;
}
