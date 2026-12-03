import { readPage } from "@/features/resources/reader";
import { prepareSearch } from "./search";

export async function loadSearchRows(request?: typeof fetch) {
  return prepareSearch(await readPage("search-index", request));
}
