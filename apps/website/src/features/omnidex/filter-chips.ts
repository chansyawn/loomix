import { m } from "@/paraglide/messages.js";
import { filterSelectionValues, flattenFilterOptions, toggleFilterSelection } from "./filter-types";
import type { FilterGroup } from "./filter-types";

import type { FilterChip } from "@/features/wiki-pages/list-page/results-summary";

export function listFilterChips<K extends string>(
  groups: FilterGroup<K>[],
  selected: Record<K, string[]>,
  onFilter: (key: K, values: string[]) => void,
): FilterChip[] {
  return groups.flatMap((group) =>
    filterSelectionValues(group, selected[group.key]).map((value) => {
      const option = flattenFilterOptions(group.options).find((item) => item.value === value)!;
      return {
        key: `${group.key}-${value}`,
        label: m.filter_chip({
          group: group.label,
          value: option.chipLabel ?? option.label,
        }),
        remove: () =>
          onFilter(group.key, toggleFilterSelection(group, value, false, selected[group.key])),
      };
    }),
  );
}
