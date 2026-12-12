import { formatFurnitureSize } from "./size";
import { m } from "@/paraglide/messages.js";
import { displayValues } from "@/features/omnidex/display-values";
import { omnidexEntryLocation } from "@/features/omnidex/entry-location";
import { Link } from "@tanstack/react-router";
import type { FurnitureRow, FurnitureSet } from "./model";
import { recordColumns, MembershipCell } from "@/features/omnidex/table-columns";
import {
  numericColumn,
  textColumn,
  tableLinkClassName,
} from "@/features/wiki-pages/list-page/table-columns";
import type { ListColumn } from "@/features/wiki-pages/list-page/table-columns";
import { useOmnidexOrigin } from "@/features/omnidex/navigation";
import { indexMembership } from "@/features/omnidex/data/membership";
import type { View } from "./search";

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
      numericColumn("members", m.label_about_members(), 128, (record) =>
        "componentIds" in record && record.componentIds !== null
          ? String(record.componentIds.length)
          : null,
      ),
    ];
  const memberships = indexMembership(groups, (group) => group.componentIds);
  const complete = groups.every((entry) => entry.componentIds !== null);
  return [
    ...common,
    textColumn("category", m.category(), 160, (row) =>
      "classificationTags" in row ? row.classificationTags.at(-1)?.label : null,
    ),
    textColumn("type", m.type(), 160, (record) =>
      "furnitureType" in record ? record.furnitureType?.label : null,
    ),
    numericColumn("size", m.footprint(), 152, (record) =>
      "size" in record && record.size ? formatFurnitureSize(record.size) : null,
    ),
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
