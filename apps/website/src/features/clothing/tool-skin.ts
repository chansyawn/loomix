import type { Collection, ListedItem } from "@loomix/schema/catalog";

export function isToolSkin(record: ListedItem | Collection): boolean {
  return "kind" in record && record.kind === "clothing" && record.toolSkin === true;
}
