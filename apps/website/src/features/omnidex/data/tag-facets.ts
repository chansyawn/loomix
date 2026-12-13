import type { GameplayTagIndex } from "@loomix/schema/gameplay-tags";
import type { Choice, FilterOption } from "../filters/filter-types";

type TagOption = Pick<FilterOption, "value" | "label" | "chipLabel">;

export function directOptions(index: GameplayTagIndex, ids: readonly number[]) {
  return ids.flatMap((id) => {
    const label = index.get(id).displayName;
    return label && index.isPublic(id) ? [{ value: String(id), label }] : [];
  });
}

export function uniqueChoices(values: readonly Choice[]): Choice[] {
  return [...new Map(values.map((option) => [option.value, option])).values()];
}

export function projectTagFacet(
  index: GameplayTagIndex,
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
    const labels: string[] = [];
    for (const tag of path.slice(0, end).reverse()) {
      if (tag.displayName && index.isPublic(tag.id)) {
        labels.push(tag.displayName);
        options.set(tag.id, {
          depth: labels.length,
          option: {
            value: String(tag.id),
            label: tag.displayName,
            chipLabel: labels.join(" / "),
          },
        });
      }
    }
  }
  return [...options.values()]
    .sort((left, right) => left.depth - right.depth)
    .map((entry) => entry.option);
}

export function facetOptions(options: readonly TagOption[]): TagOption[] {
  const unique = [...new Map(options.map((option) => [option.value, option])).values()];
  const labels = new Map<string, number>();
  for (const { label } of unique) labels.set(label, (labels.get(label) ?? 0) + 1);
  return unique.map(({ value, label, chipLabel }) => ({
    value,
    label: labels.get(label)! > 1 ? (chipLabel ?? label) : label,
  }));
}
