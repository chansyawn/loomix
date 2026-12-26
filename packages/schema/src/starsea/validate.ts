import type { Item } from "../catalog/index.ts";
import { createIssueCollector } from "../common/identity.ts";
import type { Dataset } from "../dataset/index.ts";

export function validateStarsea(
  { starsea, vignettes, catalog, gameplayTags }: Dataset,
  items: ReadonlyMap<number, Item>,
  neighbors: ReadonlySet<number>,
) {
  const { issues, issue, unique } = createIssueCollector("invalid_reference", ["starsea"]);
  unique(starsea.regions, (region) => region.id, ["regions"]);
  unique(starsea.islets, (islet) => islet.id, ["islets"]);
  unique(starsea.iconStyles, (style) => style.id, ["iconStyles"]);
  const templates = new Set(vignettes.templates.map(({ id }) => id));
  const tags = new Set(gameplayTags.tags.map(({ id }) => id));
  const deposits = new Set(
    catalog.gathering.flatMap((group) => (group.activity === "mining" ? [group.itemId] : [])),
  );
  unique(starsea.mineralSpawns, (group) => group.id, ["mineralSpawns"]);
  starsea.mineralSpawns.forEach(({ candidates }, index) => {
    const path = ["mineralSpawns", index, "candidates"];
    unique(candidates, (candidate) => candidate.itemId, path);
    candidates.forEach(({ itemId }, position) => {
      if (!deposits.has(itemId)) issue([...path, position], `Unknown mining target ${itemId}`);
    });
  });
  unique(starsea.flowerSpawns, (group) => group.id, ["flowerSpawns"]);
  starsea.flowerSpawns.forEach(({ id, itemIds }, index) => {
    const path = ["flowerSpawns", index, "itemIds"];
    const collection = catalog.collections.find(
      (entry) => entry.id === id && entry.memberKind === "plant",
    );
    unique(itemIds, (itemId) => itemId, path);
    itemIds.forEach((itemId, position) => {
      const item = items.get(itemId);
      if (
        item?.kind !== "plant" ||
        item.plantType !== "flower" ||
        !collection?.memberIds?.includes(itemId)
      )
        issue([...path, position], `Expected flower ${itemId} in collection ${id}`);
    });
  });
  const islets = new Set(starsea.islets.map((islet) => islet.id));
  const styles = new Set(starsea.iconStyles.map((style) => style.id));
  const linkedIslets = new Set<number>();
  const checkIslets = (ids: number[], path: (string | number)[]) => {
    unique(ids, (id) => id, path);
    ids.forEach((id, index) => {
      if (!islets.has(id)) issue([...path, index], `Unknown islet ${id}`);
      linkedIslets.add(id);
    });
  };
  starsea.regions.forEach((region, index) => {
    const path = ["regions", index];
    checkIslets(region.explorationIsletIds, [...path, "explorationIsletIds"]);
    unique(region.creatureSpawns, (group) => `${group.tagId}:${group.variant}`, [
      ...path,
      "creatureSpawns",
    ]);
    region.creatureSpawns.forEach(({ tagId, candidates }, groupIndex) => {
      const groupPath = [...path, "creatureSpawns", groupIndex];
      if (!tags.has(tagId)) issue([...groupPath, "tagId"], `Unknown spawn category ${tagId}`);
      const candidatePath = [...groupPath, "candidates"];
      unique(candidates, (candidate) => candidate.itemId, candidatePath);
      candidates.forEach(({ itemId, vignetteId }, position) => {
        if (items.get(itemId)?.kind !== "creature")
          issue([...candidatePath, position, "itemId"], `Expected creature ${itemId}`);
        if (vignetteId !== null && !templates.has(vignetteId))
          issue([...candidatePath, position, "vignetteId"], `Unknown vignette ${vignetteId}`);
      });
    });
    if (region.map) {
      const { station, islets, gates } = region.map;
      unique([station, ...islets, ...gates], ({ x, y }) => `${x},${y}`, [...path, "map"]);
      unique(islets, ({ id }) => id, [...path, "map", "islets"]);
      const mapped = new Set(islets.map(({ id }) => id));
      if (
        mapped.size !== region.explorationIsletIds.length ||
        region.explorationIsletIds.some((id) => !mapped.has(id))
      )
        issue([...path, "map", "islets"], "Map must cover exactly the exploration islets");
      unique(gates, ({ targetRegionId }) => targetRegionId, [...path, "map", "gates"]);
      gates.forEach(({ targetRegionId }, gateIndex) => {
        const target = starsea.regions.find(({ id }) => id === targetRegionId);
        if (
          target === region ||
          !target?.map?.gates.some((gate) => gate.targetRegionId === region.id)
        )
          issue([...path, "map", "gates", gateIndex], "Missing paired gate in another region");
      });
    }
    unique(region.encounters, (entry) => entry.neighborId, [...path, "encounters"]);
    region.encounters.forEach((entry, encounterIndex) => {
      const encounterPath = [...path, "encounters", encounterIndex];
      if (!neighbors.has(entry.neighborId))
        issue([...encounterPath, "neighborId"], `Unknown neighbor ${entry.neighborId}`);
      if (entry.candidateIsletIds)
        checkIslets(entry.candidateIsletIds, [...encounterPath, "candidateIsletIds"]);
    });
  });
  starsea.islets.forEach((islet, index) => {
    const path = ["islets", index];
    if (!linkedIslets.has(islet.id)) issue(path, `Unlinked islet ${islet.id}`);
    if (!styles.has(islet.iconStyleId))
      issue([...path, "iconStyleId"], `Unknown icon style ${islet.iconStyleId}`);
    for (const field of ["displayedCreatureIds", "displayedSpecialtyIds"] as const) {
      const ids = islet[field] ?? [];
      unique(ids, (id) => id, [...path, field]);
      ids.forEach((id, itemIndex) => {
        const item = items.get(id);
        if (!item) issue([...path, field, itemIndex], `Unknown item ${id}`);
        else if (field === "displayedCreatureIds" && !["creature", "reference"].includes(item.kind))
          issue([...path, field, itemIndex], `Expected creature or reference item ${id}`);
      });
    }
  });
  return issues;
}
