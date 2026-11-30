import { hasCatalogItemDetail } from "@loomix/schema/catalog";
import type { ReleaseCheck } from "../types.ts";

export const searchCheck: ReleaseCheck = {
  id: "global-search/destinations",
  run({ dataset, searchIndex }) {
    const { catalog, neighbors, starsea, vignettes } = dataset;
    const expected = {
      item: catalog.items.filter(hasCatalogItemDetail),
      collection: catalog.collections,
      recipe: catalog.items.filter((item) => item.kind === "dish" && item.cooking),
      neighbor: neighbors.neighbors,
      region: starsea.regions,
      islet: starsea.islets,
      vignette: vignettes.templates,
      flowerSeries: catalog.collections.filter(
        (series) => series.memberKind === "plant" && series.flowerHybridization,
      ),
    };
    const validTargets = new Set(
      Object.entries(expected).flatMap(([kind, records]) =>
        records.map((row) => `${kind}/${row.id}`),
      ),
    );
    const seen = new Set<string>();
    const issues = [];
    for (const { kind, id } of searchIndex) {
      const path = `${kind}/${id}`;
      if (!validTargets.has(path) || seen.has(path))
        issues.push({ path, message: "搜索目的地无效或重复" });
      seen.add(path);
    }
    return { issues, summary: `${seen.size} 个搜索目的地` };
  },
};
