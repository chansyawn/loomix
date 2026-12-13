import { m } from "@/paraglide/messages.js";
import { displayValues } from "@/features/omnidex/display/display-values";
import type { DishesTab } from "./data";
import { recordColumns, MembershipCell } from "@/features/omnidex/table-columns";
import { numericColumn, textColumn } from "@/features/wiki-pages/list-page/table-columns";
import type { ListColumn } from "@/features/wiki-pages/list-page/table-columns";
import { indexMembership } from "@/features/omnidex/data/membership";
import { effectSummary, formatTastes } from "./presentation";
import type { DishView as View } from "./search";

export type DishesRow = DishesTab<View>["rows"][number];
type Series = DishesTab<"items">["series"][number];

export function dishesTableColumns(view: View, groups: Series[] = []): ListColumn<DishesRow>[] {
  const common = recordColumns<DishesRow>();
  if (view === "series")
    return [
      ...common,

      numericColumn("members", m.label_about_members(), 128, (record) =>
        "memberCount" in record && record.memberCount !== null
          ? m.dish_count({ count: record.memberCount })
          : null,
      ),
    ];
  const memberships = indexMembership(groups, (group) => group.dishIds);
  const complete = groups.every((entry) => entry.dishIds !== null);
  return [
    ...common,
    numericColumn("strength", m.strength(), 156, (row) =>
      "strength" in row ? row.strength : null,
    ),
    textColumn("difficulty", m.difficulty(), 144, (record) =>
      "difficulty" in record ? (record.difficulty?.label ?? null) : null,
    ),
    textColumn("tastes", m.label_taste(), 112, (record) =>
      "difficulty" in record ? formatTastes(record.tastes) : null,
    ),
    textColumn("galaxyFlavor", m.label_galactic_flavor(), 160, (record) =>
      "difficulty" in record ? displayValues(record.galaxyFlavor) : null,
    ),
    textColumn("cookware", m.cookware(), 160, (record) =>
      "difficulty" in record ? (record.cookware?.label ?? null) : null,
    ),
    textColumn("unlockCondition", m.unlock_conditions(), 240, (record) =>
      "unlock" in record ? (record.unlock?.label ?? "—") : null,
    ),
    textColumn("effects", m.special_effects(), 320, (record) =>
      "effects" in record ? effectSummary(record.effects) : null,
    ),
    {
      id: "series",
      header: m.belongs_to_series(),
      width: 240,
      cell: (record) => (
        <MembershipCell
          noun={m.search_series()}
          groups={memberships.get(record.id) ?? []}
          complete={complete}
        />
      ),
    },
  ];
}
