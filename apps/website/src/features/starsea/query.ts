import { queryChoices } from "@/features/wiki-pages/list-page/choice-query";
import type { StarseaSearch } from "./search";
import type { StarseaIslet } from "./view";

export function filterIslets(
  islets: StarseaIslet[],
  { q, region }: Pick<StarseaSearch, "q" | "region">,
) {
  return queryChoices(islets, q, String(region ?? ""), (islet) =>
    islet.regions.map(({ id }) => String(id)),
  );
}
