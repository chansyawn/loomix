import { m } from "@/paraglide/messages.js";
import { localizedLabel } from "@/features/localization/display-label";
import { displayValues } from "../display-values";
import { catalogEntryLocation } from "@/features/omnidex/entry-location";
import { Link } from "@tanstack/react-router";
import type { FurnitureItem, FurnitureSet } from "./model";
import { recordColumns, MembershipCell } from "../table-columns";
import { textColumn, tableLinkClassName } from "@/features/wiki-pages/list-page/table-columns";
import type { ListColumn } from "@/features/wiki-pages/list-page/table-columns";
import { useOmnidexOrigin } from "@/features/omnidex/navigation";
import { indexMembership } from "../data/membership";
import type { View } from "./search";

export type FurnitureRow = FurnitureItem | FurnitureSet;

function MemberLinks({ groups, complete }: { groups: FurnitureSet[]; complete: boolean }) {
  const origin = useOmnidexOrigin();
  return (
    <MembershipCell
      groups={groups}
      complete={complete}
      noun={m.set_group()}
      renderLink={(entry) => (
        <Link
          key={entry.id}
          {...catalogEntryLocation(entry)}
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
  labels?: Readonly<Record<string, string>>,
): ListColumn<FurnitureRow>[] {
  const common = recordColumns<FurnitureRow>();
  if (view === "sets")
    return [
      ...common,
      textColumn("members", localizedLabel("成员数量"), 128, (record) =>
        "componentIds" in record && record.componentIds !== null
          ? String(record.componentIds.length)
          : null,
      ),
      textColumn("description", localizedLabel("描述"), 320, (record) => record.description),
    ];
  const memberships = indexMembership(groups, (group) => group.componentIds);
  const complete = groups.every((entry) => entry.componentIds !== null);
  return [
    ...common,
    textColumn("category", "分类", 112, (record) =>
      "category" in record ? localizedLabel(record.category ?? "") : null,
    ),
    textColumn("type", "类型", 160, (record) =>
      "category" in record && record.furnitureCategory
        ? (labels?.[record.furnitureCategory] ?? record.furnitureCategory)
        : null,
    ),
    textColumn("size", "尺寸", 112, (record) => ("category" in record ? record.size : null)),
    textColumn("colors", "颜色", 144, (record) =>
      "category" in record ? displayValues(record.colors) : null,
    ),
    textColumn("materials", "材质", 144, (record) =>
      "category" in record ? displayValues(record.materials) : null,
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
