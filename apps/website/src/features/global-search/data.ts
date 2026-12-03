import { readPage } from "@/features/resources/reader";
import { prepareSearch, type SearchRows } from "./search";

const searchRows = new WeakMap<typeof fetch, Promise<SearchRows>>();

export function loadSearchRows(request: typeof fetch = fetch): Promise<SearchRows> {
  const cached = searchRows.get(request);
  if (cached) return cached;
  const pending = readPage("search-index", request)
    .then(prepareSearch)
    .catch((error: unknown) => {
      searchRows.delete(request);
      throw error;
    });
  searchRows.set(request, pending);
  return pending;
}
