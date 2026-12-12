import type { GameplayTagIndex } from "@loomix/schema/gameplay-tags";
import type { Choice, FilterOption } from "../filter-types";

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
  const options = new Map<number, TagOption>();
  for (const id of ids) {
    const path = index.ancestors(id);
    const end = path.findIndex(({ id }) => id === root.id);
    if (end < 0) continue;
    const labels: string[] = [];
    for (const tag of path.slice(0, end).reverse()) {
      if (tag.displayName && index.isPublic(tag.id)) {
        labels.push(tag.displayName);
        options.set(tag.id, {
          value: String(tag.id),
          label: tag.displayName,
          chipLabel: labels.join(" / "),
        });
      }
    }
  }
  return [...options.values()].sort((a, b) => Number(a.value) - Number(b.value));
}

export function facetOptions(options: readonly TagOption[]): TagOption[] {
  const unique = [...new Map(options.map((option) => [option.value, option])).values()];
  const labels = disambiguateTagLabels(unique);
  return unique.map(({ chipLabel: _path, ...option }) => {
    const label = labels.get(option.value);
    return label ? { ...option, label } : option;
  });
}

export function disambiguateTagLabels(options: readonly TagOption[]): Map<string, string> {
  const count = (names: string[]) => {
    const result = new Map<string, number>();
    for (const name of names) result.set(name, (result.get(name) ?? 0) + 1);
    return result;
  };
  const labels = count(options.map(({ label }) => label));
  const paths = options.map(({ label, chipLabel }) =>
    (labels.get(label) ?? 0) > 1 ? (chipLabel ?? label) : label,
  );
  const pathCounts = count(paths);
  const changes = new Map<string, string>();
  options.forEach(({ label, value }, index) => {
    const path = paths[index];
    const display = (pathCounts.get(path) ?? 0) > 1 ? `${path} · ${value}` : path;
    if (display !== label) changes.set(value, display);
  });
  return changes;
}

export function matchesFacet(
  selected: readonly string[],
  options: readonly TagOption[],
  row: readonly TagOption[],
) {
  const valid = selected.filter((value) => options.some((option) => option.value === value));
  return valid.length === 0 || row.some((option) => valid.includes(option.value));
}
