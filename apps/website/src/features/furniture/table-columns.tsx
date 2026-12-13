import { formatFurnitureSize } from "./size";
import { m } from "@/paraglide/messages.js";
import { displayValues } from "@/features/omnidex/display/display-values";
import type { FurnitureRow, FurnitureSet } from "./model";
import { recordColumns, MembershipCell } from "@/features/omnidex/table-columns";
import { numericColumn, textColumn } from "@/features/wiki-pages/list-page/table-columns";
import type { ListColumn } from "@/features/wiki-pages/list-page/table-columns";
import { indexMembership } from "@/features/omnidex/data/membership";
import type { View } from "./search";

export function furnitureTableColumns(
  view: View,
  groups: FurnitureSet[] = [],
): ListColumn<FurnitureRow>[] {
  const common = recordColumns<FurnitureRow>(view === "sets" ? "wide" : undefined);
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
        <MembershipCell
          noun={m.furniture_set()}
          groups={memberships.get(record.id) ?? []}
          complete={complete}
        />
      ),
    },
  ];
}
