import { m } from "@/paraglide/messages.js";
import { displayValues } from "../display-values";
import { catalogEntryLocation } from "@/features/omnidex/entry-location";
import { Link } from "@tanstack/react-router";
import type { DishesTab } from "./data";
import { recordColumns, MembershipCell } from "../table-columns";
import { textColumn, tableLinkClassName } from "@/features/wiki-pages/list-page/table-columns";
import type { ListColumn } from "@/features/wiki-pages/list-page/table-columns";
import { useOmnidexOrigin } from "@/features/omnidex/navigation";
import { indexMembership } from "../data/membership";
import { effectSummary, formatTastes } from "./presentation";
import type { DishView as View } from "./search";

export type DishesRow = DishesTab<View>["rows"][number];
type Series = DishesTab<"items">["series"][number];

function MemberLinks({ groups, complete }: { groups: Series[]; complete: boolean }) {
  const origin = useOmnidexOrigin();
  return (
    <MembershipCell
      groups={groups}
      complete={complete}
      noun={m.search_series()}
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

export function dishesTableColumns(view: View, groups: Series[] = []): ListColumn<DishesRow>[] {
  const common = recordColumns<DishesRow>();
  if (view === "series")
    return [
      ...common,

      textColumn("members", "成员数量", 128, (record) =>
        "memberCount" in record && record.memberCount !== null
          ? `${record.memberCount} 道菜肴`
          : null,
      ),
      textColumn("description", "描述", 320, (record) =>
        "description" in record ? record.description : null,
      ),
    ];
  const memberships = indexMembership(groups, (group) => group.dishIds);
  const complete = groups.every((entry) => entry.dishIds !== null);
  return [
    ...common,
    textColumn("difficulty", "难度", 112, (record) =>
      "difficulty" in record ? record.difficulty : null,
    ),
    textColumn("tastes", "口味", 112, (record) =>
      "difficulty" in record ? formatTastes(record.tastes) : null,
    ),
    textColumn("galaxyFlavor", "星系风味", 160, (record) =>
      "difficulty" in record ? displayValues(record.galaxyFlavor) : null,
    ),
    textColumn("cookware", "炊具", 160, (record) =>
      "difficulty" in record ? record.cookware : null,
    ),
    textColumn("unlockCondition", "解锁条件", 240, (record) =>
      "unlockLabel" in record ? (record.unlockLabel ?? "—") : null,
    ),
    textColumn("effects", "效果", 320, (record) =>
      "effectLabels" in record ? effectSummary(record.effectLabels) : null,
    ),
    {
      id: "series",
      header: m.belongs_to_series(),
      width: 240,
      cell: (record) => (
        <MemberLinks groups={memberships.get(record.id) ?? []} complete={complete} />
      ),
    },
  ];
}
