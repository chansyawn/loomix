import { localizedLabel } from "@/features/localization/display-label";
import { m } from "@/paraglide/messages.js";
import { filterSelectionValues, flattenFilterOptions, toggleFilterSelection } from "./filter-types";
import type { FilterGroup } from "./filter-types";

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
        label: m.filter_chip({
          group: localizedLabel(group.label),
          value:
            option?.chipLabel ??
            (option?.localized ? option.label : localizedLabel(option?.label ?? value)),
        }),
        remove: () =>
          onFilter(group.key, toggleFilterSelection(group, value, false, selected[group.key])),
      };
    }),
  );
  if (search.value)
    chips.unshift({
      key: "q",
      label: m.filter_chip({ group: m.search(), value: search.value }),
      remove: search.clear,
    });
  return chips;
}
