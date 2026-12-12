import { getLocale } from "@/paraglide/runtime.js";
import { missing, ungrouped } from "./search-fields";
import type { FilterGroup, FilterOption } from "./filter-types";

export function acceptedValues(selected: string[], options: readonly FilterOption[]) {
  const allowed = new Set(options.map((option) => option.value));
  return selected.filter((value) => allowed.has(value));
}

export function createFilterCounter<Key extends string>(
  selection: Record<Key, readonly string[]>,
  requireAll?: Key,
) {
  const counts = new Map<Key, Map<string, number>>();

  function countsFor(key: Key) {
    const existing = counts.get(key);
    if (existing) return existing;
    const group = new Map<string, number>();
    counts.set(key, group);
    return group;
  }

  function matches(
    values: Partial<Record<Key, readonly string[] | ReadonlySet<string>>>,
    count = true,
  ) {
    let failed: Key | undefined;
    for (const key in values) {
      const selected = selection[key];
      if (!selected.length) continue;
      const options = values[key]!;
      const has = (value: string) =>
        "has" in options ? options.has(value) : options.includes(value);
      if (key === requireAll ? selected.every(has) : selected.some(has)) continue;
      if (failed !== undefined) return false;
      failed = key;
    }
    if (count) {
      for (const key in values) {
        if (failed !== undefined && failed !== key) continue;
        const group = countsFor(key);
        const options = values[key]!;
        for (const value of "has" in options ? options : new Set(options))
          group.set(value, (group.get(value) ?? 0) + 1);
      }
    }
    return failed === undefined;
  }

  function groups(
    input: FilterGroup<Key>[],
    order?: readonly Key[],
    preserve: readonly Key[] = [],
  ): FilterGroup<Key>[] {
    const ordered = order
      ? [...input].sort((left, right) => order.indexOf(left.key) - order.indexOf(right.key))
      : input;
    const collator = new Intl.Collator(getLocale(), { numeric: true });
    const last = (value: string) => Number(value === missing || value === ungrouped);
    return ordered.map((group) => {
      const totals = counts.get(group.key);
      function counted(option: FilterOption): FilterOption {
        const count = totals?.get(option.value) ?? 0;
        return {
          ...option,
          count,
          disabled: count === 0,
          ...(option.children && { children: option.children.map(counted) }),
        };
      }
      const options = group.options.map(counted);
      if (!group.tree && group.key !== "rarities" && !preserve.includes(group.key))
        options.sort(
          (left, right) =>
            last(left.value) - last(right.value) || collator.compare(left.label, right.label),
        );
      return { ...group, options };
    });
  }
  return { matches, groups, countsFor };
}
