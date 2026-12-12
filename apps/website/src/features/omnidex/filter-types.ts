import { m } from "@/paraglide/messages.js";
import { getLocale } from "@/paraglide/runtime.js";
import { facetOptions } from "./data/tag-facets";
import type { ConceptImage, NamedImages } from "./data/concept-images";
export function withOptionIcons(options: FilterOption[], images?: NamedImages): FilterOption[] {
  return options.map((option) => {
    const icon = images?.get(option.value);
    return icon ? { ...option, icon } : option;
  });
}
export type FilterOption = {
  value: string;
  label: string;
  chipLabel?: string;
  icon?: ConceptImage;
  children?: FilterOption[];
  count?: number;
  disabled?: boolean;
  selectable?: boolean;
  defaultExpanded?: boolean;
};

export type Choice = Pick<FilterOption, "value" | "label">;

export function choiceOptions(rows: readonly (readonly Choice[] | null)[], missing: string) {
  const options = facetOptions(rows.flatMap((values) => values ?? [])).sort((left, right) =>
    left.label.localeCompare(right.label, getLocale()),
  );
  if (rows.some((values) => !values?.length)) options.push({ value: missing, label: m.missing() });
  return options;
}

export function filterValues(values: readonly Choice[] | null, missing: string): string[] {
  return values?.length ? values.map(({ value }) => value) : [missing];
}

export type FilterGroup<K extends string> = {
  key: K;
  label: string;
  options: FilterOption[];
  fullWidth?: boolean;
  tree?: boolean;
  selectionMode?: "cascade" | "independent";
  description?: string;
};

export function flattenFilterOptions(options: FilterOption[]): FilterOption[] {
  return options.flatMap((option) => [option, ...flattenFilterOptions(option.children ?? [])]);
}

function findFilterOptionPath(options: FilterOption[], value: string): FilterOption[] | null {
  for (const option of options) {
    if (option.value === value) return [option];
    const childPath = findFilterOptionPath(option.children ?? [], value);
    if (childPath) return [option, ...childPath];
  }
  return null;
}

function selectableSubtreeValues(option: FilterOption): string[] {
  return flattenFilterOptions([option])
    .filter((item) => item.selectable !== false)
    .map((item) => item.value);
}

export function summarizeFilterTreeSelection(
  options: FilterOption[],
  selected: string[],
): string[] {
  const selectedSet = new Set(selected);
  const summary: string[] = [];

  const visit = (option: FilterOption) => {
    const descendants = (option.children ?? []).flatMap(selectableSubtreeValues);
    if (
      option.selectable !== false &&
      selectedSet.has(option.value) &&
      descendants.every((value) => selectedSet.has(value))
    ) {
      summary.push(option.value);
      return;
    }
    for (const child of option.children ?? []) visit(child);
  };

  for (const option of options) visit(option);
  return summary;
}

export function filterSelectionValues<K extends string>(
  group: FilterGroup<K>,
  selected: string[],
): string[] {
  const allowed = new Set(flattenFilterOptions(group.options).map((option) => option.value));
  const valid = selected.filter((value) => allowed.has(value));
  return group.tree && group.selectionMode !== "independent"
    ? summarizeFilterTreeSelection(group.options, valid)
    : valid;
}

export function toggleFilterSelection<K extends string>(
  group: FilterGroup<K>,
  value: string,
  checked: boolean,
  selected: string[],
): string[] {
  if (group.tree && group.selectionMode !== "independent")
    return toggleFilterTreeSelection(group.options, value, checked, selected);
  return checked ? [...new Set([...selected, value])] : selected.filter((item) => item !== value);
}

export function expandedFilterTreeValues(options: FilterOption[], selected: string[]): Set<string> {
  const expanded = new Set<string>();
  const visit = (option: FilterOption): boolean => {
    const childSelected = (option.children ?? []).map(visit).some(Boolean);
    if (option.defaultExpanded || childSelected) expanded.add(option.value);
    return selected.includes(option.value) || childSelected;
  };
  options.forEach(visit);
  return expanded;
}

export function toggleFilterTreeSelection(
  options: FilterOption[],
  value: string,
  checked: boolean,
  selected: string[],
): string[] {
  const path = findFilterOptionPath(options, value);
  if (!path) return selected;

  const next = new Set(selected);
  const target = path.at(-1)!;
  for (const item of selectableSubtreeValues(target)) {
    if (checked) next.add(item);
    else next.delete(item);
  }

  for (let index = path.length - 2; index >= 0; index--) {
    const ancestor = path[index];
    if (ancestor.selectable === false) continue;
    const descendants = (ancestor.children ?? []).flatMap(selectableSubtreeValues);
    if (descendants.length > 0 && descendants.every((item) => next.has(item)))
      next.add(ancestor.value);
    else next.delete(ancestor.value);
  }

  const ordered = flattenFilterOptions(options).map((option) => option.value);
  const known = new Set(ordered);
  return [
    ...ordered.filter((item) => next.has(item)),
    ...selected.filter((item) => next.has(item) && !known.has(item)),
  ];
}

export function filterTree(
  options: FilterOption[],
  matchesLabel: (label: string) => boolean,
): FilterOption[] {
  return options.flatMap((option) => {
    const matches = matchesLabel(option.label);
    const children = matches
      ? (option.children ?? [])
      : filterTree(option.children ?? [], matchesLabel);
    return matches || children.length > 0 ? [{ ...option, children }] : [];
  });
}
