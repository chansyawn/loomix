import type { Item } from "../catalog/index.ts";
import { createIssueCollector } from "../common/identity.ts";
import { vignetteObjectIds, vignetteTargets, type Vignettes } from "./index.ts";

export function validateVignettes(
  { templates, fallbackItems }: Vignettes,
  items: ReadonlyMap<number, Item>,
  tags: ReadonlySet<number>,
  neighbors: ReadonlySet<number>,
) {
  const { issues, issue, unique } = createIssueCollector("invalid_reference", ["vignettes"]);
  unique(templates, ({ id }) => id, ["templates"]);
  unique(fallbackItems, ({ id }) => id, ["fallbackItems"]);
  const fallback = new Set(fallbackItems.map(({ id }) => id));
  const requiredFallback = new Set<number>();

  templates.forEach((template, index) => {
    const path = ["templates", index];
    for (const id of vignetteObjectIds(template)) {
      if (items.has(id)) continue;
      requiredFallback.add(id);
      if (!fallback.has(id)) issue(path, `Unknown vignette item ${id}`);
    }
    for (const target of vignetteTargets(template))
      if ("allTagIds" in target)
        for (const id of target.allTagIds)
          if (!tags.has(id)) issue(path, `Unknown vignette tag ${id}`);
    const { creatureItemId, neighborId } = template;
    if (creatureItemId !== null && items.get(creatureItemId)?.kind !== "creature")
      issue([...path, "creatureItemId"], `Invalid vignette creature ${creatureItemId}`);
    if (neighborId !== null && !neighbors.has(neighborId))
      issue([...path, "neighborId"], `Unknown vignette neighbor ${neighborId}`);
  });
  fallbackItems.forEach(({ id }, index) => {
    if (!requiredFallback.has(id))
      issue(["fallbackItems", index], `Unneeded vignette fallback ${id}`);
  });
  return issues;
}
