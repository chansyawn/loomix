import type { EntrySummary } from "./entry";

export function indexMembership<Group>(
  groups: readonly Group[],
  memberIds: (group: Group) => readonly number[] | null,
): Map<number, Group[]> {
  const index = new Map<number, Group[]>();
  for (const group of groups)
    for (const id of memberIds(group) ?? []) {
      const memberships = index.get(id);
      if (memberships) memberships.push(group);
      else index.set(id, [group]);
    }
  return index;
}

export type CollectionMembers = ReadonlyMap<
  number,
  readonly (EntrySummary | { id: number })[] | null
>;

export function indexCollectionMembers<Group extends { id: number }>(
  groups: readonly Group[],
  memberIds: (group: Group) => readonly number[] | null,
  items: readonly EntrySummary[],
): CollectionMembers {
  const byId = new Map(items.map((item) => [item.id, item]));
  return new Map(
    groups.map((group) => [
      group.id,
      memberIds(group)?.map((id) => byId.get(id) ?? { id }) ?? null,
    ]),
  );
}
