import { m } from "@/paraglide/messages.js";
import { Skeleton } from "@/ui/components/skeleton";
import { OverflowList } from "@/ui/components/overflow-list";
import { OverflowText, OverflowTooltip } from "@/ui/components/overflow-text";
import { EntryLink, textLinkClass } from "@/features/entry-relations/links";
import type { ResourceState } from "@/features/resources/use-resource";
import {
  MissingCell,
  numericColumn,
  type ListColumn,
} from "@/features/wiki-pages/list-page/table-columns";
import { collectionLabels } from "./collection-labels";
import { indexMembership, type CollectionMembers } from "./data/membership";
import { omnidexEntryLocation } from "./entry-location";
import { RelatedItemsCell } from "./related-items-cell";

function UnknownMembers() {
  return (
    <span className="text-muted-foreground">
      <OverflowText>{m.members_unknown()}</OverflowText>
    </span>
  );
}

export function memberCountColumn<T>(count: (row: T) => number | null | undefined) {
  return numericColumn("members", m.label_about_members(), "attribute", count);
}

export function membershipColumn<Group extends { id: number; name: string }>(
  kind: keyof typeof collectionLabels,
  groups: readonly Group[],
  memberIds: (group: Group) => readonly number[] | null,
): ListColumn<{ id: number }> {
  const memberships = indexMembership(groups, memberIds);
  const complete = groups.every((group) => memberIds(group) !== null);
  return {
    id: kind === "furniture" ? "sets" : kind === "clothing" ? "outfits" : "series",
    header:
      kind === "furniture"
        ? m.set()
        : kind === "clothing"
          ? m.belongs_to_outfit()
          : m.belongs_to_series(),
    width: "relation",
    cell: (record) => (
      <MembershipCell
        noun={collectionLabels[kind].group}
        groups={memberships.get(record.id) ?? []}
        complete={complete}
      />
    ),
  };
}

export function MembershipCell({
  groups,
  complete,
  noun,
}: {
  groups: readonly { id: number; name: string }[];
  complete: boolean;
  noun: string;
}) {
  if (!groups.length)
    return complete ? <MissingCell label={m.no_membership({ group: noun })} /> : <UnknownMembers />;
  return (
    <OverflowList
      label={noun}
      items={groups}
      layout="wrap"
      getKey={(group) => group.id}
      renderItem={(group, mode) => {
        const destination = omnidexEntryLocation(group);
        if (mode === "expanded") {
          return (
            <EntryLink {...destination} className={textLinkClass}>
              {group.name}
            </EntryLink>
          );
        }
        return (
          <OverflowTooltip>
            <EntryLink
              {...destination}
              className={`block w-fit max-w-full min-w-0 ${textLinkClass}`}
            >
              <OverflowText lines={mode === "preview" ? 1 : 2}>{group.name}</OverflowText>
            </EntryLink>
          </OverflowTooltip>
        );
      }}
    />
  );
}

export function collectionMembersColumn(
  kind: keyof typeof collectionLabels,
  members?: ResourceState<CollectionMembers>,
): ListColumn<{ id: number }> {
  const { group, anchor } = collectionLabels[kind];
  const header = m.group_members({ group });
  return {
    id: "memberItems",
    header,
    width: "long",
    cell: (record) => {
      if (!members || members.status === "loading") return <Skeleton className="h-4 w-2/3" />;
      if (members.status === "error")
        return (
          <OverflowTooltip>
            <EntryLink
              {...omnidexEntryLocation(record)}
              hash={anchor}
              className={`block w-fit max-w-full ${textLinkClass}`}
            >
              <OverflowText>{header}</OverflowText>
            </EntryLink>
          </OverflowTooltip>
        );
      const items = members.value.get(record.id);
      if (!items) return <UnknownMembers />;
      if (!items.length) return <MissingCell label={m.group_empty({ group })} />;
      return <RelatedItemsCell label={header} items={items} />;
    },
  };
}
