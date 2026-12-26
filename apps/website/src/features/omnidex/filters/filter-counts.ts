import { getLocale } from "@/paraglide/runtime.js";
import { missing, ungrouped } from "./search-fields";
import type { FilterGroup, FilterOption } from "./filter-types";

type FilterValues<Key extends string> = Partial<
  Record<Key, readonly string[] | ReadonlySet<string>>
>;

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

  function matches(values: FilterValues<Key>, count = true, counted?: Map<Key, Set<string>>) {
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
        const seen = counted?.get(key) ?? new Set<string>();
        for (const value of options) {
          if (seen.has(value)) continue;
          seen.add(value);
          group.set(value, (group.get(value) ?? 0) + 1);
        }
        counted?.set(key, seen);
      }
    }
    return failed === undefined;
  }

  // 同一条目有多组关联条件时，逐组匹配，每个选项只为这个条目计数一次。
  function forItem() {
    const counted = new Map<Key, Set<string>>();
    return (values: FilterValues<Key>) => matches(values, true, counted);
  }

  function groups<GroupKey extends Key>(
    input: FilterGroup<GroupKey>[],
    order?: readonly Key[],
    preserve: readonly Key[] = [],
  ): FilterGroup<GroupKey>[] {
    const ordered = order
      ? [...input].sort((left, right) => order.indexOf(left.key) - order.indexOf(right.key))
      : input;
    const collator = new Intl.Collator(getLocale(), { numeric: true });
    const last = (value: string) => Number(value === missing || value === ungrouped);
    return ordered
      .filter((group) => !group.hideWhenEmpty || group.options.length)
      .map((group) => {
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
  return { matches, forItem, groups, countsFor };
}
