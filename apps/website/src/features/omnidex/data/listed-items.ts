import { searchAliases } from "@loomix/schema/website-resources";
import { isListedItem, type Item } from "@loomix/schema/catalog";

export function indexListedItems(items: readonly Item[]) {
  return new Map(items.filter(isListedItem).map((item) => [item.id, item]));
}
export function itemAliases(item: Item, target?: { name: string }) {
  return searchAliases(
    item.name,
    item.kind === "creature" ? item.scientificName : null,
    target?.name,
  );
}
