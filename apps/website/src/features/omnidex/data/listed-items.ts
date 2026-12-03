import { isListedItem, type Item } from "@loomix/schema/catalog";

export function indexListedItems(items: readonly Item[]) {
  return new Map(items.filter(isListedItem).map((item) => [item.id, item]));
}
