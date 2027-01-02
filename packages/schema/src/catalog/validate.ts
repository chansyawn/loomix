import { createIssueCollector } from "../common/identity.ts";
import type { ValidationIssue } from "../common/identity.ts";
import { growthPlantIds, validateGrowth } from "./growth.ts";
import type { Catalog } from "./index.ts";
import type { Item, ItemKind } from "./items.ts";
import { CatchOutcomeSchema } from "./hangouts.ts";
import type { GatheringReward } from "./gathering.ts";

export function validateCatalog(catalog: Catalog): ValidationIssue[] {
  const { issues, issue, unique } = createIssueCollector("invalid_reference", ["catalog"]);
  unique([...catalog.items, ...catalog.collections], (entry) => entry.id, ["entries"]);
  const labels = new Map<number, string | null>();
  for (const group of ["items", "collections"] as const) {
    catalog[group].forEach((entry, index) => {
      if (!("acquisitionHints" in entry)) return;
      entry.acquisitionHints?.forEach(({ sourceId, label }, position) => {
        if (labels.has(sourceId) && labels.get(sourceId) !== label)
          issue(
            [group, index, "acquisitionHints", position],
            `Conflicting acquisition hint ${sourceId}`,
          );
        labels.set(sourceId, label);
      });
    });
  }
  unique(catalog.inspoBoxes, (entry) => entry.id, ["inspoBoxes"]);
  const inspoBoxs = new Set(catalog.inspoBoxes.map((entry) => entry.id));
  const usedInspoBoxs = new Set<number>();
  const items = new Map<number, Item>(catalog.items.map((item) => [item.id, item]));
  unique(catalog.rewardDisplays, (entry) => entry.id, ["rewardDisplays"]);
  unique(catalog.categoryRewards, (entry) => entry.id, ["categoryRewards"]);
  unique(catalog.categoryRewards, (entry) => `${entry.category}:${entry.threshold}`, [
    "categoryRewards",
  ]);
  const rewardIds = new Set(
    catalog.items.filter((item) => item.kind !== "reference").map((item) => item.id),
  );
  for (const [index, display] of catalog.rewardDisplays.entries()) {
    if (rewardIds.has(display.id))
      issue(["rewardDisplays", index], "Listed item duplicated as a display prize");
    rewardIds.add(display.id);
  }
  const checkRewards = (rewards: { itemId: number }[], path: (string | number)[]) => {
    for (const [index, reward] of rewards.entries())
      if (!rewardIds.has(reward.itemId))
        issue([...path, index, "itemId"], `Unknown reward ${reward.itemId}`);
  };
  catalog.collections.forEach((entry, index) =>
    checkRewards(entry.completionRewards, ["collections", index, "completionRewards"]),
  );
  catalog.categoryRewards.forEach((entry, index) =>
    checkRewards(entry.rewards, ["categoryRewards", index, "rewards"]),
  );
  unique(catalog.gathering, (group) => group.id, ["gathering"]);
  const dropLimitCounts = new Map<number, number>();
  catalog.gathering.forEach((group, index) => {
    const path = ["gathering", index];
    const target = group.activity === "digging" ? group.ruleId : group.itemId;
    if (group.id !== `${group.activity}:${target}`)
      issue([...path, "id"], "Gathering identity must match its activity and target");
    if (group.activity !== "digging") {
      const item = items.get(group.itemId);
      if (group.activity === "mining" ? item?.kind !== "reference" : item?.kind !== "plant")
        issue([...path, "itemId"], `Invalid gathering target ${group.itemId}`);
    }
    unique(group.rewards, (reward) => `${reward.itemId}:${reward.quantity}`, [...path, "rewards"]);
    const weighted = group.rewards.some(({ weight }) => weight !== null);
    group.rewards.forEach(
      ({ itemId, weight, dailyDropLimit, specialDrop }: GatheringReward, position) => {
        const rewardPath = [...path, "rewards", position];
        const item = items.get(itemId);
        if (!item || item.kind === "reference")
          issue([...rewardPath, "itemId"], `Invalid gathering reward ${itemId}`);
        if (weight === null && (weighted || dailyDropLimit || specialDrop))
          issue([...rewardPath, "weight"], "Missing weight for gathering probability");
        if (specialDrop && item?.kind !== "material")
          issue([...rewardPath, "specialDrop"], "Expected a mining material");
        if (dailyDropLimit) {
          const { groupId, count } = dailyDropLimit;
          if (item?.kind !== "inspoCard")
            issue([...rewardPath, "dailyDropLimit"], "Expected an Inspo Card from felling");
          const previous = dropLimitCounts.get(groupId);
          if (previous !== undefined && previous !== count)
            issue([...rewardPath, "dailyDropLimit", "count"], `Conflicting drop limit ${groupId}`);
          dropLimitCounts.set(groupId, count);
        }
      },
    );
  });
  const hangoutItems = new Set<number>();
  unique(catalog.hangoutGames, (game) => game.id, ["hangoutGames"]);
  unique(catalog.hangoutGames, (game) => game.activity, ["hangoutGames"]);
  catalog.hangoutGames.forEach((game, index) => {
    const path = ["hangoutGames", index];
    if (game.activity === "treasure") {
      const { itemId } = game.reward;
      const box = items.get(itemId);
      if (box?.kind !== "utilityItem" || !box.giftBox)
        issue([...path, "reward", "itemId"], `Expected treasure gift box ${itemId}`);
      hangoutItems.add(itemId);
      return;
    }
    for (const outcome of CatchOutcomeSchema.options) {
      unique(game[outcome], (reward) => reward.itemId, [...path, outcome]);
      game[outcome].forEach(({ itemId }, position) => {
        const item = items.get(itemId);
        if (!item || item.kind === "reference")
          issue([...path, outcome, position, "itemId"], `Invalid hangout reward ${itemId}`);
        hangoutItems.add(itemId);
      });
    }
  });
  const stageIds = new Set<number>();
  const flowerStages = new Map<number, number>();
  for (const [index, stock] of catalog.items.entries()) {
    if (stock.kind !== "flowerPlant") continue;
    for (const field of ["seedlingItemId", "budItemId"] as const) {
      const id = stock[field];
      if (items.get(id)?.kind !== "growthStage" || flowerStages.has(id))
        issue(["items", index, field], `Expected a distinct flower growth stage ${id}`);
      flowerStages.set(id, field === "seedlingItemId" ? stock.budItemId : stock.id);
    }
  }
  unique(catalog.shops, (shop) => shop.id, ["shops"]);
  unique(catalog.purchaseOffers, (offer) => offer.id, ["purchaseOffers"]);
  const shops = new Map(
    catalog.shops.map((shop, index) => {
      const tabs = shop.tabs ?? [];
      unique(tabs, (tab) => String(tab.id), ["shops", index, "tabs"]);
      return [shop.id, new Set(tabs.map((tab) => tab.id))] as const;
    }),
  );
  for (const [index, offer] of catalog.purchaseOffers.entries()) {
    const shopTabs = shops.get(offer.shopId);
    if (!shopTabs) issue(["purchaseOffers", index, "shopId"], "Unknown shop");
    for (const key of ["deliveredItemId", "currencyItemId"] as const)
      if (!items.has(offer[key]))
        issue(["purchaseOffers", index, key], `Unknown item ${offer[key]}`);
    const sources = offer.sources ?? [];
    unique(sources, ({ kind, shopLevel }) => `${kind}:${shopLevel}`, [
      "purchaseOffers",
      index,
      "sources",
    ]);
    for (const [sourceIndex, { tabIds, onDisplay }] of sources.entries()) {
      const path = ["purchaseOffers", index, "sources", sourceIndex, "tabIds"];
      if (onDisplay && tabIds.length) issue(path, "Display sources cannot have shop tabs");
      unique(tabIds, String, path);
      for (const [tabIndex, tabId] of tabIds.entries())
        if (shopTabs && !shopTabs.has(tabId))
          issue([...path, tabIndex], `Unknown shop tab ${tabId}`);
    }
  }
  if (
    !catalog.cookingMastery.length &&
    catalog.sellPrices.some(({ price }) => price.kind === "ingredients")
  )
    issue(["cookingMastery"], "Ingredient pricing requires cooking mastery levels");
  for (const [index, level] of catalog.cookingMastery.entries()) {
    if (level.id !== index + 1)
      issue(["cookingMastery", index, "id"], "Expected consecutive cooking mastery levels");
    if (index > 0 && level.saleBonusBasisPoints === null)
      issue(["cookingMastery", index, "saleBonusBasisPoints"], "Missing cooking mastery bonus");
  }
  unique(catalog.sellPrices, (price) => `${price.shopId}:${price.itemId}`, ["sellPrices"]);
  for (const [
    index,
    { id, shopId, itemId, currencyItemId, price },
  ] of catalog.sellPrices.entries()) {
    const item = items.get(itemId);
    const path = ["sellPrices", index];
    if (id !== `${shopId}:${itemId}`) issue([...path, "id"], "Expected shop and item key");
    if (!shops.has(shopId)) issue([...path, "shopId"], "Unknown shop");
    if (!items.has(currencyItemId)) issue([...path, "currencyItemId"], "Unknown currency");
    if (!item || item.kind === "reference") {
      issue([...path, "itemId"], `Expected listed item ${itemId}`);
      continue;
    }
    if (shopId === "glennsGoods") {
      if (currencyItemId !== 200002) issue([...path, "currencyItemId"], "Expected Glims");
      const kind =
        item.kind === "dish" ? "ingredients" : item.kind === "creature" ? "creatureStars" : "base";
      if (price.kind !== kind) issue([...path, "price"], `Expected ${kind} sell price`);
      if (item.kind === "dish" && !item.cookingRecipe)
        issue([...path, "price"], "Dish sell pricing requires a cooking recipe");
    } else if (shopId === "neighborWardrobe") {
      if (currencyItemId !== 200014)
        issue([...path, "currencyItemId"], "Expected wardrobe currency");
      if (price.kind !== "base") issue([...path, "price"], "Expected base sell price");
      if (item.kind !== "clothing" && item.kind !== "appearance")
        issue([...path, "itemId"], "Expected player wear or appearance");
    } else {
      issue([...path, "shopId"], "Shop does not support selling");
    }
  }
  const checkItems = (
    ids: readonly number[],
    path: (string | number)[],
    kinds?: readonly ItemKind[],
  ) => {
    unique(ids, (id) => id, path);
    ids.forEach((id, index) => {
      const kind = items.get(id)?.kind;
      if (!kind || (kinds && !kinds.includes(kind)))
        issue([...path, index], `Unknown ${kinds?.join("/") ?? "item"} ${id}`);
    });
  };
  catalog.items.forEach((item, index) => {
    const path = ["items", index];
    if (item.kind === "reference") return;
    unique(item.tagIds, (id) => id, [...path, "tagIds"]);
    switch (item.kind) {
      case "utilityItem": {
        if (!item.giftBox) break;
        const { rewards, sources } = item.giftBox;
        const boxPath = [...path, "giftBox"];
        if (
          !sources.some((source) => source.kind !== "otherBox") &&
          !hangoutItems.has(item.id) &&
          !catalog.purchaseOffers.some((offer) => offer.deliveredItemId === item.id)
        )
          issue([...boxPath, "sources"], "Gift box has no acquisition source");
        unique(rewards, (reward) => reward.itemId, [...boxPath, "rewards"]);
        rewards.forEach(({ itemId }, position) => {
          const reward = items.get(itemId);
          if (!reward || reward.kind === "reference" || itemId === item.id)
            issue([...boxPath, "rewards", position, "itemId"], `Invalid gift box reward ${itemId}`);
        });
        unique(sources, (source) => JSON.stringify(source), [...boxPath, "sources"]);
        sources.forEach((source, position) => {
          const sourcePath = [...boxPath, "sources", position];
          if ("itemId" in source && (source.itemId === item.id || !items.has(source.itemId)))
            issue([...sourcePath, "itemId"], `Invalid source item ${source.itemId}`);
          if (source.kind === "shop" && !shops.has(source.shopId))
            issue([...sourcePath, "shopId"], "Unknown shop");
        });
        break;
      }
      case "appearanceUnlockCard": {
        const appearance = items.get(item.unlocksAppearanceId);
        if (appearance?.kind !== "appearance")
          issue([...path, "unlocksAppearanceId"], `Expected appearance for card ${item.id}`);
        else if (item.front && !appearance.image)
          issue([...path, "front"], `Missing appearance icon for card ${item.id}`);
        break;
      }
      case "neighborHouseBlueprint":
        if (item.image?.variant !== "illustration")
          issue([...path, "image"], `Missing blueprint illustration ${item.id}`);
        break;
      case "cookingRecipeItem": {
        const product = items.get(item.dishId);
        if (product?.kind !== "dish" || !product.cookingRecipe)
          issue([...path, "dishId"], `Expected dish with cooking recipe ${item.dishId}`);
        if (!item.image && !product?.image)
          issue([...path, "front"], `Missing usable foreground for cooking recipe item ${item.id}`);
        break;
      }
      case "inspoCard": {
        const product = items.get(item.craftingRecipe.productItemId);
        if (!product || product.kind === "reference" || product.id === item.id)
          issue(
            [...path, "craftingRecipe", "productItemId"],
            `Unknown formal product ${item.craftingRecipe.productItemId}`,
          );
        if (!(product && product.kind !== "reference" && product.image) && !item.image)
          issue([...path, "front"], `Missing usable foreground for creation card ${item.id}`);
        if (item.inspoBoxId !== null) {
          if (!inspoBoxs.has(item.inspoBoxId))
            issue([...path, "inspoBoxId"], `Unknown creation card set ${item.inspoBoxId}`);
          usedInspoBoxs.add(item.inspoBoxId);
        }
        checkItems(
          item.craftingRecipe.craftingMaterials?.map((material) => material.itemId) ?? [],
          [...path, "craftingRecipe", "craftingMaterials"],
        );
        break;
      }
      case "neighborOutfit":
        if (item.neighborId === null && item.playerItemId === null)
          issue([...path, "neighborId"], "Neighbor outfit needs a resolvable association");
        unique(item.bodyTypes, (type) => type, [...path, "bodyTypes"]);
        if (item.playerItemId !== null)
          checkItems([item.playerItemId], [...path, "playerItemId"], ["clothing", "reference"]);
        break;
      case "creature":
        if (item.size && item.size.min > item.size.max) issue([...path, "size"], "Invalid range");
        break;
      case "plant":
        if (item.fruitItemId !== null)
          checkItems(
            [item.fruitItemId],
            [...path, "fruitItemId"],
            ["plant", "material", "reference"],
          );
        break;
      case "cropPlant":
      case "flowerPlant": {
        const harvest = items.get(item.harvestItemId);
        const category = item.kind === "cropPlant" ? "crop" : "flower";
        if (harvest?.kind !== "plant" || harvest.plantType !== category)
          issue([...path, "harvestItemId"], `Expected ${category} harvest ${item.harvestItemId}`);
        break;
      }
      case "seed":
        for (const message of validateGrowth(item.growth)) issue([...path, "growth"], message);
        checkItems(growthPlantIds(item.growth), [...path, "growth", "stages"], ["plant"]);
        for (const [stageIndex, stage] of item.growth.stages.entries()) {
          const stock = items.get(stage.stageItemId);
          stageIds.add(stage.stageItemId);
          const next = flowerStages.get(stage.stageItemId);
          if (
            next !== undefined &&
            (item.growth.kind !== "staged" ||
              item.growth.stages[stageIndex + 1]?.stageItemId !== next)
          )
            issue([...path, "growth", "stages", stageIndex], "Flower stage order mismatch");
          if (!stock || !["growthStage", "plant", "cropPlant", "flowerPlant"].includes(stock.kind))
            issue(
              [...path, "growth", "stages", stageIndex, "stageItemId"],
              `Invalid growth stage ${stage.stageItemId}`,
            );
          if (
            (stock?.kind === "cropPlant" || stock?.kind === "flowerPlant") &&
            stock.harvestItemId !== stage.relatedPlantId
          )
            issue(
              [...path, "growth", "stages", stageIndex, "relatedPlantId"],
              "Stage harvest mismatch",
            );
        }
        break;
      case "dish":
        item.cookingRecipe?.slots.forEach((slot, slotIndex) => {
          const slotPath = [...path, "cookingRecipe", "slots", slotIndex];
          if (slot.kind === "tags") checkItems(slot.itemIds, [...slotPath, "itemIds"]);
          else if (!items.has(slot.itemId))
            issue([...slotPath, "itemId"], `Unknown item ${slot.itemId}`);
        });
        if (item.cookingRecipe?.tastes)
          unique(item.cookingRecipe.tastes, (taste) => taste, [...path, "cookingRecipe", "tastes"]);
        break;
    }
  });
  catalog.items.forEach((item, index) => {
    if (item.kind === "plant" && item.marketPriceRange && item.plantType !== "crop")
      issue(["items", index, "marketPriceRange"], "Only crops have market price ranges");
    if (item.kind === "plant" && (item.areaLoad !== undefined) !== stageIds.has(item.id))
      issue(
        ["items", index, "areaLoad"],
        "Only plants that are growth stages carry their own area load",
      );
    if (item.kind === "growthStage" && !stageIds.has(item.id) && !flowerStages.has(item.id))
      issue(["items", index, "id"], `Growth stage ${item.id} has no seed or flower plant`);
  });
  catalog.collections.forEach((collection, index) => {
    const hasAcquisitionHints =
      collection.memberKind === "furniture" || collection.memberKind === "clothing";
    if ((collection.acquisitionHints !== undefined) !== hasAcquisitionHints)
      issue(
        ["collections", index, "acquisitionHints"],
        "Only furniture and clothing collections require acquisition hints",
      );
    if (collection.memberIds !== null)
      checkItems(
        collection.memberIds,
        ["collections", index, "memberIds"],
        [collection.memberKind],
      );
    if (collection.flowerBreeding === null) return;
    const path = ["collections", index, "flowerBreeding"];
    if (collection.memberKind !== "plant")
      issue(path, "Flower breeding requires a plant collection");
    const members = new Set(collection.memberIds ?? []);
    unique(
      collection.flowerBreeding,
      ({ parentItemIds, productItemId }) => {
        const [first, second] = parentItemIds;
        return `${Math.min(first, second)}:${Math.max(first, second)}:${productItemId}`;
      },
      path,
    );
    collection.flowerBreeding.forEach(({ parentItemIds, productItemId }, recipeIndex) => {
      if (parentItemIds[0] > parentItemIds[1])
        issue([...path, recipeIndex, "parentItemIds"], "Flower parents must be in ID order");
      for (const id of [...parentItemIds, productItemId])
        if (!members.has(id) || items.get(id)?.kind !== "plant")
          issue([...path, recipeIndex], `Unknown plant collection member ${id}`);
    });
  });
  catalog.inspoBoxes.forEach((entry, index) => {
    if (!usedInspoBoxs.has(entry.id))
      issue(["inspoBoxes", index], `Creation card set ${entry.id} has no admitted cards`);
  });
  return issues;
}
