import { m } from "@/paraglide/messages.js";
import { facetOptions } from "../data/tag-facets";
export type FilterOption = {
  value: string;
  label: string;
  chipLabel?: string;
  children?: FilterOption[];
  count?: number;
  disabled?: boolean;
  selectable?: boolean;
  defaultExpanded?: boolean;
};

export type Choice = Pick<FilterOption, "value" | "label">;

export function choiceOptions(rows: readonly (readonly Choice[] | null)[], missing: string) {
  const options = facetOptions(rows.flatMap((values) => values ?? []));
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
  hideWhenEmpty?: boolean;
  tree?: boolean;
  selectionMode?: "cascade" | "independent";
  description?: string;
};

export function selectedFilterCount<Key extends string>(
  query: Record<Key, string[]>,
  keys: readonly Key[],
) {
  return keys.reduce((count, key) => count + query[key].length, 0);
}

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

function acceptedValues(options: FilterOption[], selected: string[]) {
  if (!selected.length) return selected;
  const allowed = new Set(options.flatMap(selectableSubtreeValues));
  return selected.filter((value) => allowed.has(value));
}

export function resolveFilterQuery<Key extends string, Query extends Record<Key, string[]>>(
  groups: FilterGroup<Key>[],
  query: Query,
): Query {
  const filters: Partial<Record<Key, string[]>> = {};
  for (const group of groups) {
    const selected = query[group.key];
    if (selected.length) filters[group.key] = acceptedValues(group.options, selected);
  }
  return { ...query, ...filters };
}

export function filterSelectionValues<K extends string>(
  group: FilterGroup<K>,
  selected: string[],
): string[] {
  const valid = acceptedValues(group.options, selected);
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
