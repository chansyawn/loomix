import { m } from "@/paraglide/messages.js";
import type { FilterChip } from "@/features/wiki-pages/list-page/filter-summary";
import { filterSelectionValues, flattenFilterOptions, toggleFilterSelection } from "./filter-types";
import type { FilterGroup } from "./filter-types";
import { missing } from "./search-fields";

const standaloneValues = new Set([
  "rarities",
  "themeSeasons",
  "flowerColors",
  "colors",
  "series",
  "sets",
  "outfits",
]);

export function listFilterChips<K extends string>(
  groups: FilterGroup<K>[],
  selected: Record<K, string[]>,
  onFilter: (key: K, values: string[]) => void,
): FilterChip[] {
  const shortLabelCounts = new Map<string, number>();
  const chips = groups.flatMap((group) => {
    const values = filterSelectionValues(group, selected[group.key]);
    if (!values.length) return [];
    const options = new Map(
      flattenFilterOptions(group.options).map((option) => [option.value, option]),
    );
    return values.map((value) => {
      const option = options.get(value)!;
      const name = option.chipLabel ?? option.label;
      const shortLabel = standaloneValues.has(group.key) && value !== missing ? name : undefined;
      if (shortLabel) shortLabelCounts.set(shortLabel, (shortLabelCounts.get(shortLabel) ?? 0) + 1);
      return {
        key: `${group.key}-${value}`,
        label: m.filter_chip({ group: group.label, value: name }),
        shortLabel,
        remove: () =>
          onFilter(group.key, toggleFilterSelection(group, value, false, selected[group.key])),
      };
    });
  });
  return chips.map((chip) =>
    chip.shortLabel && shortLabelCounts.get(chip.shortLabel) !== 1
      ? { ...chip, shortLabel: undefined }
      : chip,
  );
}
