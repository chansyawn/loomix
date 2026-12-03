import {
  filterSelectionValues,
  flattenFilterOptions,
  toggleFilterSelection,
} from "@loomix/schema/website-views/omnidex/filter-types";
import type { FilterGroup } from "@loomix/schema/website-views/omnidex/filter-types";

import type { FilterChip } from "@/features/wiki-pages/list-page/results-summary";

export function listFilterChips<K extends string>(
  groups: FilterGroup<K>[],
  selected: Record<K, string[]>,
  onFilter: (key: K, values: string[]) => void,
  search: { value: string; clear: () => void },
): FilterChip[] {
  const chips = groups.flatMap((group) =>
    filterSelectionValues(group, selected[group.key]).map((value) => {
      const option = flattenFilterOptions(group.options).find((item) => item.value === value);
      return {
        key: `${group.key}-${value}`,
        label: option?.chipLabel ?? `${group.label}：${option?.label ?? value}`,
        remove: () =>
          onFilter(group.key, toggleFilterSelection(group, value, false, selected[group.key])),
      };
    }),
  );
  if (search.value)
    chips.unshift({ key: "q", label: `搜索：${search.value}`, remove: search.clear });
  return chips;
}
