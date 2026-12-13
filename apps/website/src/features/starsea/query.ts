import { queryChoices } from "@/features/wiki-pages/list-page/choice-query";
import type { StarseaSearch } from "./search";
import type { StarseaIslet } from "./view";

export function filterIslets(islets: StarseaIslet[], search: StarseaSearch) {
  return queryChoices(islets, search, String(search.region ?? ""), (islet) =>
    islet.regions.map(({ id }) => String(id)),
  );
}
