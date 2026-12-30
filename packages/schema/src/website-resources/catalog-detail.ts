import { isListedItem, type Item } from "../catalog/items.ts";

// 卡片指向解锁结果，房屋图纸指向友邻。它们保留在资料集，但没有独立物品详情。
export function hasCatalogItemDetail(item: Item) {
  return (
    isListedItem(item) &&
    item.kind !== "inspoCard" &&
    item.kind !== "cookingRecipeItem" &&
    item.kind !== "appearanceUnlockCard" &&
    item.kind !== "neighborHouseBlueprint"
  );
}
