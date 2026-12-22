import { m } from "@/paraglide/messages.js";
import type { CollectionMembers } from "@/features/omnidex/data/membership";
import {
  collectionMembersColumn,
  memberCountColumn,
  membershipColumn,
} from "@/features/omnidex/collection-columns";
import { omnidexNameColumn } from "@/features/omnidex/table-columns";
import type { ResourceState } from "@/features/resources/use-resource";
import {
  numericColumn,
  textColumn,
  textListColumn,
  type ListColumn,
} from "@/features/wiki-pages/list-page/table-columns";
import type { DishesTab } from "./data";
import { effectLabels, formatTastes } from "./presentation";
import type { DishView } from "./search";

export type DishesRow = DishesTab<DishView>["rows"][number];
type Series = DishesTab<"items">["series"][number];

export function dishesTableColumns(
  view: DishView,
  groups: Series[] = [],
  members?: ResourceState<CollectionMembers>,
): ListColumn<DishesRow>[] {
  if (view === "series")
    return [
      omnidexNameColumn<DishesRow>({
        fallbackImage: (row) => ("preview" in row ? row.preview[0]?.image : undefined),
      }),
      memberCountColumn((row) => ("memberCount" in row ? row.memberCount : null)),
      collectionMembersColumn("dish", members),
    ];
  return [
    omnidexNameColumn<DishesRow>(),
    numericColumn("strength", m.strength(), "attribute", (row) =>
      "strength" in row ? row.strength : null,
    ),
    textColumn("tastes", m.label_taste(), "short", (row) =>
      "tastes" in row ? formatTastes(row.tastes) : null,
    ),
    textListColumn("effects", m.special_effects(), "relation", (row) =>
      "effects" in row ? effectLabels(row.effects) : null,
    ),
    textColumn("difficulty", m.difficulty(), "attribute", (row) =>
      "difficulty" in row ? row.difficulty?.label : null,
    ),
    textColumn("cookware", m.cookware(), "attribute", (row) =>
      "cookware" in row ? row.cookware?.label : null,
    ),
    textListColumn("galaxyFlavor", m.label_galactic_flavor(), "attribute", (row) =>
      "galaxyFlavor" in row ? row.galaxyFlavor : null,
    ),
    textColumn("unlockCondition", m.unlock_conditions(), "relation", (row) =>
      "unlock" in row ? row.unlock?.label : null,
    ),
    membershipColumn("dish", groups, (group) => group.dishIds),
  ];
}
