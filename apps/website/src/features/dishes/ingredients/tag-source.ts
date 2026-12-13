import type { GameplayTagIndex } from "@loomix/schema/gameplay-tags";
import { INGREDIENT_TAG_GROUPS, type IngredientTagGroupKey } from "./tag-filter-policy.ts";

export interface IngredientTag {
  id: number;
  internalName: string;
  name: string;
  parentId: number | null;
  group: IngredientTagGroupKey;
}

export interface IngredientTagSource {
  tags: readonly IngredientTag[];
  byId: ReadonlyMap<number, IngredientTag>;
  childrenByParentId: ReadonlyMap<number, readonly number[]>;
  visibleIds: ReadonlySet<number>;
  tagIdsByItemId: ReadonlyMap<number, ReadonlySet<number>>;
  itemIds: readonly number[];
  groupRootIds: Record<IngredientTagGroupKey, readonly number[]>;
}

export type IngredientTagFilterSource = Omit<IngredientTagSource, "itemIds">;

export function indexIngredientTagNodes(tags: readonly IngredientTag[]) {
  const byId = new Map(tags.map((tag) => [tag.id, tag]));
  const childrenByParentId = new Map<number, number[]>();
  for (const tag of tags) {
    if (tag.parentId === null) continue;
    const children = childrenByParentId.get(tag.parentId) ?? [];
    children.push(tag.id);
    childrenByParentId.set(tag.parentId, children);
  }
  return { byId, childrenByParentId };
}

function emptySource(): IngredientTagSource {
  return {
    tags: [],
    byId: new Map(),
    childrenByParentId: new Map(),
    visibleIds: new Set(),
    tagIdsByItemId: new Map(),
    itemIds: [],
    groupRootIds: {
      ingredientCategories: [],
      ingredientColors: [],
      ingredientQualities: [],
    },
  };
}

export function createIngredientTagSource(
  index: GameplayTagIndex,
  items: readonly { id: number; tagIds: readonly number[] }[],
): IngredientTagSource {
  const root = index.findByName("食材");
  if (!root) return emptySource();
  const subtree = index.subtree(root.id).sort((a, b) => a.id - b.id);
  const tags: IngredientTag[] = [];
  for (const tag of subtree) {
    if (tag.id === root.id || !index.isPublic(tag.id)) continue;
    const path = index.ancestors(tag.id);
    const branchIndex = path.findIndex((node) => node.parentId === root.id);
    const branch = path[branchIndex]!;
    const dimension = INGREDIENT_TAG_GROUPS.find((group) => group.rootName === branch.internalName);
    if (dimension && tag.id === branch.id) continue;
    const parents = path.slice(1, dimension ? branchIndex : branchIndex + 1);
    tags.push({
      id: tag.id,
      internalName: tag.internalName,
      name: tag.displayName!,
      parentId: parents.find((parent) => index.isPublic(parent.id))?.id ?? null,
      group: dimension?.key ?? "ingredientCategories",
    });
  }
  const { byId, childrenByParentId } = indexIngredientTagNodes(tags);

  const tagIdsByItemId = new Map<number, Set<number>>();
  for (const item of items) {
    const direct = index.select(item.tagIds, root.id);
    if (!direct.length) continue;
    const closure = new Set<number>();
    for (const tag of direct)
      for (const ancestor of index.ancestors(tag.id))
        if (byId.has(ancestor.id)) closure.add(ancestor.id);
    tagIdsByItemId.set(item.id, closure);
  }

  const itemIdsByTag = new Map<number, number[]>();
  for (const [itemId, closure] of tagIdsByItemId)
    for (const tagId of closure) {
      const ids = itemIdsByTag.get(tagId) ?? [];
      ids.push(itemId);
      itemIdsByTag.set(tagId, ids);
    }
  const visibleIds = new Set(itemIdsByTag.keys());
  const groupRootIds: Record<IngredientTagGroupKey, number[]> = {
    ingredientCategories: [],
    ingredientColors: [],
    ingredientQualities: [],
  };
  for (const tag of tags)
    if (tag.parentId === null && visibleIds.has(tag.id)) groupRootIds[tag.group].push(tag.id);

  const itemIds = new Set<number>();
  for (const { key } of INGREDIENT_TAG_GROUPS)
    for (const id of groupRootIds[key])
      for (const itemId of itemIdsByTag.get(id)!.sort((left, right) => left - right))
        itemIds.add(itemId);
  for (const id of tagIdsByItemId.keys()) itemIds.add(id);

  return {
    tags,
    byId,
    childrenByParentId,
    visibleIds,
    tagIdsByItemId,
    itemIds: [...itemIds],
    groupRootIds,
  };
}
