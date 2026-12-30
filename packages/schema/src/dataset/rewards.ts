import type { Item, ItemAmount } from "../catalog/index.ts";
import { createIssueCollector } from "../common/identity.ts";
import type { Dataset } from "./index.ts";

export function validateRewards(
  dataset: Dataset,
  items: ReadonlyMap<number, Item>,
  utilityUses: Set<number>,
) {
  const { issues, issue, unique } = createIssueCollector("invalid_reference");
  const { catalog, themeSeasons, starsea } = dataset;
  const neighbors = new Map(dataset.neighbors.neighbors.map((entry) => [entry.id, entry]));
  const collections = new Map(catalog.collections.map((entry) => [entry.id, entry]));
  const displays = new Map(catalog.rewardDisplays.map((entry) => [entry.id, entry]));
  type Path = (string | number)[];
  function reward({ itemId }: ItemAmount, path: Path) {
    const item = items.get(itemId);
    if ((!item || item.kind === "reference") && !displays.has(itemId))
      issue(path, `Unknown reward ${itemId}`);
  }
  function payment({ itemId }: ItemAmount, path: Path) {
    if (items.get(itemId)?.kind !== "utilityItem") issue(path, `Unknown currency ${itemId}`);
    utilityUses.add(itemId);
  }
  unique(
    dataset.neighbors.neighbors.flatMap((n) => n.keepsakes),
    (entry) => entry.id,
    ["neighbors", "keepsakes"],
  );
  const { commonUnlocks, rewardEvents } = dataset.neighbors;
  const titleUnlocks = commonUnlocks.filter((unlock) => unlock.unlocksExclusiveTitles);
  if (titleUnlocks.length > 1)
    issue(["neighbors", "commonUnlocks"], "Ambiguous exclusive title unlock");
  const eventKinds = new Set(rewardEvents.map(({ kind }) => kind));
  const eventPath = ["neighbors", "rewardEvents"];
  unique(
    rewardEvents.filter(({ kind }) => kind !== "inspoCard"),
    (event) => event.kind,
    eventPath,
  );
  rewardEvents.forEach(({ id }, i) => {
    if (i && rewardEvents[i - 1]!.id >= id)
      issue([...eventPath, i, "id"], "Reward event IDs must be unique and ordered");
  });
  dataset.neighbors.neighbors.forEach(({ keepsakes, exclusiveRewards }, index) => {
    const path = ["neighbors", "neighbors", index];
    unique(keepsakes, (entry) => `${entry.cost.itemId}:${entry.rank}:${entry.requiresPass}`, [
      ...path,
      "keepsakes",
    ]);
    keepsakes.forEach((entry, i) => {
      const key = [...path, "keepsakes", i];
      payment(entry.cost, [...key, "cost"]);
      if (entry.repeatCost) payment(entry.repeatCost, [...key, "repeatCost"]);
      if (
        !entry.cost.quantity &&
        (!entry.requiresPass ||
          !keepsakes.some(
            (base) =>
              !base.requiresPass &&
              base.rank === entry.rank &&
              base.cost.itemId === entry.cost.itemId,
          ))
      )
        issue(key, "A pass bonus requires a matching base tier");
      reward(entry.reward, [...key, "reward"]);
    });
    if (!exclusiveRewards) return;
    const { furnitureCollectionId, inspoCardIds, recipeItemId, clothingItemIds, titleIds } =
      exclusiveRewards;
    const key = [...path, "exclusiveRewards"];
    const furniture =
      furnitureCollectionId === null ? null : collections.get(furnitureCollectionId);
    if (furnitureCollectionId !== null && furniture?.memberKind !== "furniture")
      issue(key, "Unknown furniture set");
    for (const [kind, present] of [
      ["inspoCard", inspoCardIds.length > 0],
      ["recipe", recipeItemId !== null],
      ["clothing", clothingItemIds.length > 0],
    ] as const)
      if (present && !eventKinds.has(kind)) issue(key, `Missing reward event for ${kind}`);
    if (titleIds.length && !titleUnlocks.length) issue(key, "Missing exclusive title unlock");
    inspoCardIds.forEach((id, i) => {
      const card = items.get(id);
      const field = [...key, "inspoCardIds", i];
      if (i && inspoCardIds[i - 1]! >= id)
        issue(field, "Event card IDs must be unique and ordered");
      if (
        card?.kind !== "inspoCard" ||
        !furniture?.memberIds?.includes(card.craftingRecipe.productItemId)
      )
        issue(field, `Event card ${id} does not teach a member of this furniture set`);
    });
    if (recipeItemId !== null && items.get(recipeItemId)?.kind !== "cookingRecipeItem")
      issue(key, "Unknown recipe card");
    unique(clothingItemIds, String, [...key, "clothingItemIds"]);
    for (const id of clothingItemIds)
      if (items.get(id)?.kind !== "clothing") issue(key, `Unknown clothing ${id}`);
    unique(titleIds, String, [...key, "titleIds"]);
    for (const id of titleIds)
      if (!displays.get(id)?.kind.startsWith("title")) issue(key, `Unknown title ${id}`);
  });
  catalog.items.forEach((item, index) => {
    if (item.kind !== "lucaFruit") return;
    if (
      item.source === "neighbor"
        ? !neighbors
            .get(item.neighborId ?? 0)
            ?.keepsakes.some((entry) => entry.reward.itemId === item.id)
        : item.neighborId !== null
    )
      issue(
        ["catalog", "items", index, "neighborId"],
        "Fruit source contradicts neighbor keepsakes",
      );
    if (
      item.source === "wonder" &&
      !themeSeasons.some((season) =>
        season.wonderKeepsakes.some((entry) => entry.reward.itemId === item.id),
      )
    )
      issue(["catalog", "items", index, "source"], "Missing wonder keepsake");
  });
  unique(themeSeasons, (entry) => entry.id, ["themeSeasons"]);
  unique(themeSeasons, (entry) => entry.eventId, ["themeSeasons"]);
  themeSeasons.forEach((season, index) => {
    const path = ["themeSeasons", index];
    const {
      neighborIds,
      regionId,
      creatureIds,
      collectionIds,
      currencyItemId,
      bellItemId,
      wonderKeepsakes,
      milestones,
      volumes,
    } = season;
    if (!starsea.regions.some((region) => region.id === regionId))
      issue([...path, "regionId"], "Unknown region");
    if (
      currencyItemId === bellItemId ||
      [currencyItemId, bellItemId].some((id) => items.get(id)?.kind !== "utilityItem")
    )
      issue(path, "Invalid season currencies");
    if (
      season.endReturnItemId !== null &&
      items.get(season.endReturnItemId)?.kind !== "utilityItem"
    )
      issue([...path, "endReturnItemId"], "Unknown season-end item");
    unique(neighborIds, String, [...path, "neighborIds"]);
    for (const id of neighborIds)
      if (!neighbors.get(id)?.keepsakes.some((entry) => entry.cost.itemId === currencyItemId))
        issue([...path, "neighborIds"], `Missing season keepsakes for ${id}`);
    unique(creatureIds, String, [...path, "creatureIds"]);
    for (const id of creatureIds)
      if (items.get(id)?.kind !== "creature")
        issue([...path, "creatureIds"], `Unknown creature ${id}`);
    unique(collectionIds, String, [...path, "collectionIds"]);
    for (const id of collectionIds)
      if (collections.get(id)?.memberKind !== "creature")
        issue([...path, "collectionIds"], `Unknown series ${id}`);
    unique(wonderKeepsakes, (entry) => entry.id, [...path, "wonderKeepsakes"]);
    wonderKeepsakes.forEach((entry, i) => {
      const key = [...path, "wonderKeepsakes", i];
      if (entry.cost.itemId !== bellItemId) issue(key, "Invalid wonder keepsake currency");
      payment(entry.cost, [...key, "cost"]);
      reward(entry.reward, [...key, "reward"]);
    });
    for (const key of ["wonderPassRewards", "dailyPassRewards"] as const)
      season[key].forEach((entry, i) => reward(entry, [...path, key, i]));
    unique(milestones, (entry) => entry.id, [...path, "milestones"]);
    unique(milestones, (entry) => entry.threshold, [...path, "milestones"]);
    milestones.forEach((tier, i) =>
      tier.rewards.forEach((entry, j) => reward(entry, [...path, "milestones", i, "rewards", j])),
    );
    unique(season.limitedTitleIds, String, [...path, "limitedTitleIds"]);
    for (const id of season.limitedTitleIds) {
      if (
        !displays.get(id)?.kind.startsWith("title") ||
        !milestones.some((tier) => tier.rewards.some(({ itemId }) => itemId === id))
      )
        issue([...path, "limitedTitleIds"], `Unknown season milestone title ${id}`);
    }
    unique(volumes, (entry) => entry.id, [...path, "volumes"]);
    unique(
      volumes.flatMap((entry) => entry.chapters),
      (entry) => entry.id,
      [...path, "volumes", "chapters"],
    );
  });
  return issues;
}
