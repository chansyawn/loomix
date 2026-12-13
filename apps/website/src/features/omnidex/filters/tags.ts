import type { GameplayTagIndex } from "@loomix/schema/gameplay-tags";
import type { FilterOption } from "./filter-types";

export type TagMatchMode = "and" | "or";

export function visibleTagIds(
  index: GameplayTagIndex,
  records: readonly { tagIds: readonly number[] }[],
) {
  const visible = new Set<number>();
  for (const id of new Set(records.flatMap((record) => record.tagIds)))
    for (const tag of index.ancestors(id)) if (index.isPublic(tag.id)) visible.add(tag.id);
  return visible;
}

export function createOmnidexTagFilter(
  index: GameplayTagIndex,
  records: readonly { id: number; tagIds: readonly number[] }[],
) {
  const visibleIds = visibleTagIds(index, records);
  const tags = index.tags.filter(({ id }) => visibleIds.has(id));
  const optionsById = new Map<number, FilterOption>();
  for (const tag of tags) {
    const ancestors = index.ancestors(tag.id).reverse();
    const path = ancestors
      .filter((node) => index.isPublic(node.id))
      .map((node) => node.displayName);
    optionsById.set(tag.id, {
      value: String(tag.id),
      label: tag.displayName!,
      chipLabel: path.join(" / "),
      children: [],
    });
  }
  const roots: FilterOption[] = [];
  for (const tag of tags) {
    const option = optionsById.get(tag.id)!;
    const parent = index
      .ancestors(tag.id)
      .slice(1)
      .find(({ id }) => visibleIds.has(id));
    if (!parent) roots.push(option);
    else optionsById.get(parent.id)!.children!.push(option);
  }
  const visibleValues = new Set([...visibleIds].map(String));
  const ancestryByRecord = new Map(
    records.map((record) => [
      record.id,
      new Set(record.tagIds.flatMap((id) => index.ancestors(id).map((tag) => String(tag.id)))),
    ]),
  );
  return restoreOmnidexTagFilter({
    optionsById,
    visibleIds,
    roots,
    visibleValues,
    ancestryByRecord,
  });
}

type TagFilterData = {
  optionsById: ReadonlyMap<number, FilterOption>;
  visibleIds: ReadonlySet<number>;
  roots: readonly FilterOption[];
  visibleValues: ReadonlySet<string>;
  ancestryByRecord: ReadonlyMap<number, ReadonlySet<string>>;
};

export function restoreOmnidexTagFilter(data: TagFilterData) {
  const { optionsById, visibleIds, roots, visibleValues, ancestryByRecord } = data;
  return {
    data,
    visibleOption(id: number) {
      return visibleIds.has(id) ? optionsById.get(id) : undefined;
    },
    options() {
      return [...roots];
    },
    matches(recordId: number, selectedIds: readonly string[], mode: TagMatchMode): boolean {
      const accepted = selectedIds.filter((id) => visibleValues.has(id));
      if (accepted.length === 0) return true;
      const ancestry = ancestryByRecord.get(recordId);
      const matches = (id: string) => ancestry?.has(id) ?? false;
      return mode === "and" ? accepted.every(matches) : accepted.some(matches);
    },
    acceptSelection(selectedIds: readonly string[]): string[] {
      return selectedIds.filter((id) => visibleValues.has(id));
    },
  };
}
