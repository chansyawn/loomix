import { createNameMatcher } from "@/features/name-search/matcher";
import type { StarseaSearch } from "./search";
import type { StarseaIslet } from "@loomix/schema/website-views/starsea/view";

export function filterIslets(
  islets: StarseaIslet[],
  { q, region }: Pick<StarseaSearch, "q" | "region">,
) {
  const matchesName = createNameMatcher(q);
  return islets.filter(
    (islet) =>
      (region === null || islet.regions.some(({ id }) => id === region)) && matchesName(islet.name),
  );
}
