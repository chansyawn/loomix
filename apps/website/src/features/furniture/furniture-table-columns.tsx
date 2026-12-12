import { m } from "@/paraglide/messages.js";
import { displayValues } from "@/features/omnidex/display-values";
import { omnidexEntryLocation } from "@/features/omnidex/entry-location";
import { Link } from "@tanstack/react-router";
import type { FurnitureItem, FurnitureSet } from "./model";
import { recordColumns, MembershipCell } from "@/features/omnidex/table-columns";
import { textColumn, tableLinkClassName } from "@/features/wiki-pages/list-page/table-columns";
import type { ListColumn } from "@/features/wiki-pages/list-page/table-columns";
import { useOmnidexOrigin } from "@/features/omnidex/navigation";
import { indexMembership } from "@/features/omnidex/data/membership";
import type { View } from "./search";

export type FurnitureRow = FurnitureItem | FurnitureSet;

function MemberLinks({ groups, complete }: { groups: FurnitureSet[]; complete: boolean }) {
  const origin = useOmnidexOrigin();
  return (
    <MembershipCell
      groups={groups}
      complete={complete}
      noun={m.furniture_set()}
      renderLink={(entry) => (
        <Link
          key={entry.id}
          {...omnidexEntryLocation(entry)}
          state={{ omnidexOrigin: origin }}
          className={tableLinkClassName}
        >
          {entry.name}
        </Link>
      )}
    />
  );
}

export function furnitureTableColumns(
  view: View,
  groups: FurnitureSet[] = [],
): ListColumn<FurnitureRow>[] {
  const common = recordColumns<FurnitureRow>();
  if (view === "sets")
    return [
      ...common,
      textColumn("members", m.label_about_members(), 128, (record) =>
        "componentIds" in record && record.componentIds !== null
          ? String(record.componentIds.length)
          : null,
      ),
      textColumn("description", m.label_description(), 320, (record) => record.description),
    ];
  const memberships = indexMembership(groups, (group) => group.componentIds);
  const complete = groups.every((entry) => entry.componentIds !== null);
  return [
    ...common,
    textColumn("type", m.type(), 160, (record) =>
      "furnitureType" in record ? record.furnitureType?.label : null,
    ),
    textColumn("size", m.size(), 112, (record) => ("furnitureType" in record ? record.size : null)),
    textColumn("colors", m.color(), 144, (record) =>
      "furnitureType" in record ? displayValues(record.colors) : null,
    ),
    textColumn("materialTags", m.material(), 144, (record) =>
      "furnitureType" in record ? displayValues(record.materialTags) : null,
    ),
    {
      id: "sets",
      header: m.set(),
      width: 240,
      cell: (record) => (
        <MemberLinks groups={memberships.get(record.id) ?? []} complete={complete} />
      ),
    },
  ];
}
