import { m } from "@/paraglide/messages.js";
import { indexCollectionMembers } from "@/features/omnidex/data/membership";
import {
  collectionMembersColumn,
  memberCountColumn,
  membershipColumn,
} from "@/features/omnidex/collection-columns";
import { omnidexNameColumn } from "@/features/omnidex/table-columns";
import {
  numericColumn,
  textColumn,
  textListColumn,
  type ListColumn,
} from "@/features/wiki-pages/list-page/table-columns";
import type { FurnitureList } from "./data";
import type { FurnitureRow } from "./model";
import type { View } from "./search";
import { formatFurnitureSize } from "./size";
import { areaLoadColumn } from "@/features/omnidex/display/area-load";

export function furnitureTableColumns(
  view: View,
  data?: FurnitureList,
): ListColumn<FurnitureRow>[] {
  const groups = data?.sets ?? [];
  if (view === "sets")
    return [
      omnidexNameColumn<FurnitureRow>({ thumbnailSize: "wide" }),
      memberCountColumn((row) => ("componentIds" in row ? row.componentIds?.length : null)),
      collectionMembersColumn("furniture", {
        status: "ready",
        value: indexCollectionMembers(groups, (group) => group.componentIds, data?.items ?? []),
      }),
    ];
  return [
    omnidexNameColumn<FurnitureRow>(),
    textColumn("type", m.type(), "attribute", (row) =>
      "furnitureType" in row ? row.furnitureType?.label : null,
    ),
    numericColumn("size", m.footprint(), "attribute", (row) =>
      "size" in row && row.size ? formatFurnitureSize(row.size) : null,
    ),
    areaLoadColumn<FurnitureRow>(),
    textListColumn("colors", m.color(), "attribute", (row) =>
      "colors" in row ? row.colors : null,
    ),
    textListColumn("materialTags", m.material(), "attribute", (row) =>
      "materialTags" in row ? row.materialTags : null,
    ),
    textColumn("category", m.category(), "attribute", (row) =>
      "classificationTags" in row ? row.classificationTags.at(-1)?.label : null,
    ),
    membershipColumn("furniture", groups, (group) => group.componentIds),
  ];
}
