import type { WebsiteTagIndex } from "./website-tags.ts";
import type { Choice } from "../filters/filter-types";

export type TagOption = Choice & { parentValue?: string };

export function directOptions(index: WebsiteTagIndex, ids: readonly number[]) {
  return ids.flatMap((id) => {
    const tag = index.get(id);
    return index.isFilterable(tag) ? [{ value: String(id), label: tag.displayName }] : [];
  });
}

export function uniqueChoices(values: readonly Choice[]): Choice[] {
  return [...new Map(values.map((option) => [option.value, option])).values()];
}

export function projectTagFacet(
  index: WebsiteTagIndex,
  ids: readonly number[],
  branch: string,
): TagOption[] {
  const root = index.findByName(branch);
  if (!root) return [];
  const options = new Map<number, { depth: number; option: TagOption }>();
  for (const id of ids) {
    const path = index.ancestors(id);
    const end = path.findIndex(({ id }) => id === root.id);
    if (end < 0) continue;
    let parentValue: string | undefined;
    let depth = 0;
    for (const tag of path.slice(0, end).reverse()) {
      if (index.isFilterable(tag)) {
        const value = String(tag.id);
        options.set(tag.id, {
          depth: depth++,
          option: { value, label: tag.displayName, ...(parentValue && { parentValue }) },
        });
        parentValue = value;
      }
    }
  }
  return [...options.values()]
    .sort((left, right) => left.depth - right.depth)
    .map((entry) => entry.option);
}

export function facetOptions(options: readonly TagOption[]): Choice[] {
  const unique = new Map(options.map((option) => [option.value, option]));
  const labels = new Map<string, number>();
  for (const { label } of unique.values()) labels.set(label, (labels.get(label) ?? 0) + 1);
  const paths = new Map<string, string>();
  return [...unique.values()].map(({ value, label, parentValue }) => {
    const parent = parentValue && paths.get(parentValue);
    if (parentValue && !parent) throw new Error(`分类 ${value} 缺少上级 ${parentValue}`);
    const path = parent ? `${parent} / ${label}` : label;
    paths.set(value, path);
    return { value, label: labels.get(label)! > 1 ? path : label };
  });
}
