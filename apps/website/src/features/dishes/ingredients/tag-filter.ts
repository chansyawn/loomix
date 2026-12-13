import { m } from "@/paraglide/messages.js";
import type { FilterGroup, FilterOption } from "@/features/omnidex/filters/filter-types";
import { INGREDIENT_TAG_GROUPS, type IngredientTagGroupKey } from "./tag-filter-policy";
import type { IngredientTag, IngredientTagFilterSource } from "./tag-source";

export type IngredientTagSelection = Record<IngredientTagGroupKey, string[]>;
export type IngredientTagCounts = ReadonlyMap<number, number>;

function countableTags(source: IngredientTagFilterSource, selection?: IngredientTagSelection) {
  const groups = INGREDIENT_TAG_GROUPS.map(({ key }) => ({
    key,
    ids: selection?.[key].map(Number) ?? [],
  })).filter((group) => group.ids.length);
  return (itemId: number) => {
    const tags = source.tagIdsByItemId.get(itemId);
    if (!tags) return [];
    const failed = groups.filter((group) => !group.ids.some((id) => tags.has(id)));
    if (!failed.length) return tags;
    if (failed.length > 1) return [];
    return [...tags].filter((id) => source.byId.get(id)?.group === failed[0].key);
  };
}

export function ingredientTagCounts(
  source: IngredientTagFilterSource,
  items: Iterable<{ id: number }>,
  selection?: IngredientTagSelection,
): Map<number, number> {
  const tagsFor = countableTags(source, selection);
  const counts = new Map<number, number>();
  for (const item of items)
    for (const tagId of tagsFor(item.id)) counts.set(tagId, (counts.get(tagId) ?? 0) + 1);
  return counts;
}

export function dishIngredientTagCounts(
  source: IngredientTagFilterSource,
  candidatesByDishId: ReadonlyMap<number, readonly number[]>,
  dishes: Iterable<{ id: number }>,
  selection?: IngredientTagSelection,
): Map<number, number> {
  const tagsFor = countableTags(source, selection);
  const counts = new Map<number, number>();
  for (const dish of dishes) {
    const matched = new Set<number>();
    for (const itemId of candidatesByDishId.get(dish.id) ?? [])
      for (const tagId of tagsFor(itemId)) matched.add(tagId);
    for (const tagId of matched) counts.set(tagId, (counts.get(tagId) ?? 0) + 1);
  }
  return counts;
}

function buildOption(
  source: IngredientTagFilterSource,
  tag: IngredientTag,
  counts: IngredientTagCounts,
  path: readonly string[],
): FilterOption {
  const namePath = [...path, tag.name];
  const count = counts.get(tag.id) ?? 0;
  return {
    value: String(tag.id),
    label: tag.name,
    chipLabel: namePath.join(" / "),
    count,
    disabled: count === 0,
    children: (source.childrenByParentId.get(tag.id) ?? [])
      .filter((id) => source.visibleIds.has(id))
      .map((id) => buildOption(source, source.byId.get(id)!, counts, namePath)),
  };
}

export function ingredientFilterGroups(
  source: IngredientTagFilterSource,
  counts: IngredientTagCounts,
): FilterGroup<IngredientTagGroupKey>[] {
  return INGREDIENT_TAG_GROUPS.map((config, index) => ({
    key: config.key,
    label: {
      ingredientCategories: m.category,
      ingredientColors: m.color,
      ingredientQualities: m.ingredient_quality,
    }[config.key](),
    tree: true,
    selectionMode: "independent",
    ...(index === 0 ? { description: m.facet_hint() } : {}),
    options: source.groupRootIds[config.key].map((id) =>
      buildOption(source, source.byId.get(id)!, counts, []),
    ),
  }));
}

function acceptedIds(
  source: IngredientTagFilterSource,
  key: IngredientTagGroupKey,
  ids: readonly string[],
): number[] {
  const accepted = new Set<number>();
  for (const value of ids) {
    const id = Number(value);
    const tag = source.byId.get(id);
    if (!tag || tag.group !== key || !source.visibleIds.has(id)) continue;
    accepted.add(id);
  }
  return [...accepted];
}

export function acceptIngredientTagIds(
  source: IngredientTagFilterSource,
  key: IngredientTagGroupKey,
  ids: readonly string[],
): string[] {
  return acceptedIds(source, key, ids).map(String);
}

export function normalizeIngredientSelection(
  source: IngredientTagFilterSource,
  selection: IngredientTagSelection,
): IngredientTagSelection {
  return {
    ingredientCategories: acceptIngredientTagIds(
      source,
      "ingredientCategories",
      selection.ingredientCategories,
    ),
    ingredientColors: acceptIngredientTagIds(
      source,
      "ingredientColors",
      selection.ingredientColors,
    ),
    ingredientQualities: acceptIngredientTagIds(
      source,
      "ingredientQualities",
      selection.ingredientQualities,
    ),
  };
}

export function ingredientSelectedIds(selection: IngredientTagSelection): number[] {
  return [
    ...new Set(
      INGREDIENT_TAG_GROUPS.flatMap((config) => selection[config.key]).map((value) =>
        Number(value),
      ),
    ),
  ];
}

export function ingredientTagMatcher(
  source: IngredientTagFilterSource,
  selection: IngredientTagSelection,
): (itemId: number) => boolean {
  const groups = INGREDIENT_TAG_GROUPS.map((config) =>
    acceptedIds(source, config.key, selection[config.key]),
  ).filter((ids) => ids.length > 0);
  if (groups.length === 0) return () => true;
  return (itemId) => {
    const closure = source.tagIdsByItemId.get(itemId);
    return Boolean(closure) && groups.every((ids) => ids.some((id) => closure!.has(id)));
  };
}

export function ingredientUsageTags(
  source: IngredientTagFilterSource,
  itemId: number,
): IngredientTag[] {
  const closure = source.tagIdsByItemId.get(itemId);
  if (!closure) return [];
  return source.tags.filter((tag) => closure.has(tag.id));
}

export function ingredientLeafTags(
  source: IngredientTagFilterSource,
  itemId: number,
): IngredientTag[] {
  return ingredientUsageTags(source, itemId).filter(
    (tag) => !source.childrenByParentId.has(tag.id),
  );
}
