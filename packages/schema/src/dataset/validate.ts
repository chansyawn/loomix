import {
  createGameplayTagIndex,
  fertilizerUseTags,
  validateGameplayTags,
} from "../gameplay-tags/index.ts";
import type { Dataset } from "./index.ts";
import { ingredientExpressionTagIds } from "../catalog/recipes.ts";
import { validateLifeGuide } from "../life-guide/index.ts";
import { validateCatalog } from "../catalog/validate.ts";
import { createIssueCollector } from "../common/identity.ts";
import type { ValidationIssue } from "../common/identity.ts";
import { GiftLevelSchema } from "../neighbors/index.ts";
import { validateRewards } from "./rewards.ts";
import { validateStarsea } from "../starsea/validate.ts";
import { validateVignettes } from "../vignettes/validate.ts";
import { fertilizerBlendItemIds } from "../fertilizer-blend/index.ts";
import { validateHairDyeing } from "../hair-dyeing/validate.ts";

export function validateDataset(dataset: Dataset): ValidationIssue[] {
  const treeIssues = validateGameplayTags(dataset.gameplayTags.tags);
  const { issues, issue, unique } = createIssueCollector("invalid_reference");
  issues.push(
    ...treeIssues,
    ...validateCatalog(dataset.catalog),
    ...validateLifeGuide(dataset.lifeGuide),
  );
  const { catalog, neighbors } = dataset;
  unique(dataset.introductions, (entry) => entry.id, ["introductions"]);
  const guideIds = new Set(dataset.lifeGuide.pages.map((page) => page.id));
  dataset.introductions.forEach(({ sections }, index) => {
    sections.forEach(({ id }, section) => {
      if (guideIds.has(id))
        issue(["introductions", index, "sections", section], `Duplicate guide section ${id}`);
      guideIds.add(id);
    });
  });
  const tags = new Set(dataset.gameplayTags.tags.map((tag) => tag.id));
  const items = new Map(catalog.items.map((item) => [item.id, item]));
  const { decalGroups, decals } = dataset.construction;
  const unlocked = new Set<number>();
  for (const [key, kind] of [
    ["roads", "roadUnlock"],
    ["decalGroups", "decalGroupUnlock"],
  ] as const) {
    const entries = dataset.construction[key];
    unique(entries, (entry) => entry.id, ["construction", key]);
    entries.forEach(({ unlockItemId }, index) => {
      if (unlockItemId === null) return;
      if (items.get(unlockItemId)?.kind !== kind || unlocked.has(unlockItemId))
        issue(["construction", key, index, "unlockItemId"], `Invalid ${kind} ${unlockItemId}`);
      unlocked.add(unlockItemId);
    });
  }
  unique(decals, (entry) => entry.id, ["construction", "decals"]);
  const groups = new Set(decalGroups.map((group) => group.id));
  const usedGroups = new Set(decals.map((entry) => entry.groupId));
  for (const groupId of usedGroups)
    if (!groups.has(groupId)) issue(["construction", "decals"], `Unknown decal group ${groupId}`);
  for (const groupId of groups)
    if (!usedGroups.has(groupId))
      issue(["construction", "decalGroups"], `Empty decal group ${groupId}`);
  for (const itemId of fertilizerBlendItemIds(dataset.fertilizerBlend))
    if (!items.has(itemId)) issue(["fertilizerBlend"], `Unknown item ${itemId}`);
  const neighborIds = new Set(neighbors.neighbors.map((neighbor) => neighbor.id));
  const upgradeBlueprintIds = new Set<number>();
  issues.push(...validateStarsea(dataset, items, neighborIds));
  issues.push(...validateVignettes(dataset.vignettes, items, tags, neighborIds));
  issues.push(...validateHairDyeing(dataset.hairDyeing, items));
  const utilityUses = new Set(catalog.purchaseOffers.map(({ currencyItemId }) => currencyItemId));
  issues.push(...validateRewards(dataset, items, utilityUses));
  for (const { unlock } of dataset.hairDyeing.colorGroups) {
    if (unlock.unlockCost) utilityUses.add(unlock.unlockCost.itemId);
    if (unlock.dyeCost) utilityUses.add(unlock.dyeCost.itemId);
  }
  const checkTags = (ids: readonly number[], path: (string | number)[]) => {
    for (const id of ids) if (!tags.has(id)) issue(path, `Unknown tag ${id}`);
  };
  const tagIndex = treeIssues.length ? null : createGameplayTagIndex(dataset.gameplayTags.tags);
  const ingredientRoot = tagIndex?.findByName("食材");
  const fertilizerTags = tagIndex && fertilizerUseTags(tagIndex);
  const ingredientTags = new Set(
    ingredientRoot ? tagIndex!.subtree(ingredientRoot.id).map((tag) => tag.id) : [],
  );
  catalog.items.forEach((item, index) => {
    const path = ["catalog", "items", index];
    if (item.kind === "reference") return;
    if ((item.kind === "roadUnlock" || item.kind === "decalGroupUnlock") && !unlocked.has(item.id))
      issue(path, `Unused construction item ${item.id}`);
    if (
      item.kind === "utilityItem" &&
      !item.giftBox &&
      !utilityUses.has(item.id) &&
      !(item.description?.trim() && item.tagIds.some((id) => fertilizerTags?.has(id)))
    )
      issue([...path, "id"], `Utility item ${item.id} has no supported use`);
    checkTags(item.tagIds, [...path, "tagIds"]);
    if (item.kind === "neighborOutfit" && item.neighborId !== null)
      if (!neighborIds.has(item.neighborId))
        issue([...path, "neighborId"], `Unknown neighbor ${item.neighborId}`);
    if (item.kind === "dish")
      item.cookingRecipe?.slots.forEach((slot, slotIndex) => {
        if (slot.kind !== "tags") return;
        for (const id of ingredientExpressionTagIds(slot.expression))
          if (!ingredientTags.has(id))
            issue([...path, "cookingRecipe", "slots", slotIndex], `Unknown ingredient tag ${id}`);
      });
  });
  unique(neighbors.neighbors, (neighbor) => neighbor.id, ["neighbors", "neighbors"]);
  unique(neighbors.commonUnlocks, (entry) => entry.unlockLevel, ["neighbors", "commonUnlocks"]);
  neighbors.neighbors.forEach((neighbor, index) => {
    const path = ["neighbors", "neighbors", index];
    unique(neighbor.stories, (story) => story.chapter, [...path, "stories"]);
    unique(neighbor.upgrades, (upgrade) => upgrade.targetLevel, [...path, "upgrades"]);
    neighbor.stories.forEach(({ readingReward }, storyIndex) => {
      if (!items.has(readingReward.itemId))
        issue(
          [...path, "stories", storyIndex, "readingReward", "itemId"],
          `Unknown reward ${readingReward.itemId}`,
        );
    });
    unique(neighbor.abilities, (ability) => ability.unlockLevel, [...path, "abilities"]);
    if (neighbor.house) {
      unique(neighbor.house.stages, (stage) => stage.id, [...path, "house", "stages"]);
      unique(neighbor.house.stages, (stage) => stage.level, [...path, "house", "stages"]);
      neighbor.house.stages.forEach(({ upgrade }, stageIndex) => {
        if (!upgrade) return;
        const upgradePath = [...path, "house", "stages", stageIndex, "upgrade"];
        unique(upgrade.materials, (material) => material.itemId, [...upgradePath, "materials"]);
        upgrade.materials.forEach(({ itemId }, index) => {
          if (!items.has(itemId))
            issue([...upgradePath, "materials", index, "itemId"], `Unknown material ${itemId}`);
        });
        const { itemId } = upgrade.blueprint;
        upgradeBlueprintIds.add(itemId);
        if (items.get(itemId)?.kind !== "neighborHouseBlueprint")
          issue(
            [...upgradePath, "blueprint", "itemId"],
            `Expected neighbor house blueprint ${itemId}`,
          );
      });
    }
    for (const level of GiftLevelSchema.options) {
      const gift = neighbor.gifts[level];
      const giftPath = [...path, "gifts", level];
      unique(gift.itemIds, (id) => id, [...giftPath, "itemIds"]);
      unique(gift.tagIds, (id) => id, [...giftPath, "tagIds"]);
      for (const id of gift.itemIds)
        if (!items.has(id)) issue([...giftPath, "itemIds"], `Unknown item ${id}`);
      checkTags(gift.tagIds, [...giftPath, "tagIds"]);
    }
  });
  catalog.items.forEach((item, index) => {
    if (item.kind === "neighborHouseBlueprint" && !upgradeBlueprintIds.has(item.id))
      issue(["catalog", "items", index, "id"], `Blueprint ${item.id} has no house upgrade`);
  });
  return issues;
}
