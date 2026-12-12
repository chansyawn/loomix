import { m } from "@/paraglide/messages.js";
import { displayValues } from "@/features/omnidex/display-values";
import { omnidexEntryLocation } from "@/features/omnidex/entry-location";
import { Link } from "@tanstack/react-router";
import type { ClothingOutfit } from "./model";
import { formatNeighborOutfitBodyTypes } from "./neighbor-outfit/presentation";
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
import type { ClothingRow } from "./data";

function MemberLinks({ groups, complete }: { groups: ClothingOutfit[]; complete: boolean }) {
  const origin = useOmnidexOrigin();
  return (
    <MembershipCell
      groups={groups}
      complete={complete}
      noun={m.outfit()}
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

export function clothingTableColumns(
  view: View,
  groups: ClothingOutfit[] = [],
): ListColumn<ClothingRow>[] {
  const common = recordColumns<ClothingRow>();
  if (view === "outfits")
    return [
      ...common,

      numericColumn("members", m.label_about_members(), 128, (record) =>
        "componentIds" in record && record.componentIds !== null
          ? m.clothing_count({ count: record.componentIds.length })
          : null,
      ),
    ];
  if (view === "appearances")
    return [
      ...common,
      textColumn("category", m.category(), 160, (row) =>
        "classificationTags" in row ? displayValues(row.classificationTags) : null,
      ),
      textColumn("description", m.label_description(), 320, (record) => record.description),
    ];
  if (view === "neighborOutfit")
    return [
      ...common,
      textColumn("category", m.outfit_slot(), 112, (record) =>
        "slotName" in record ? record.slotName : null,
      ),
      textColumn("bodyTypes", m.body_types(), 176, (record) =>
        "bodyTypes" in record ? formatNeighborOutfitBodyTypes(record.bodyTypes) : null,
      ),
      numericColumn("price", m.configured_price(), 176, (record) =>
        "priceLabel" in record ? record.priceLabel : null,
      ),
    ];
  if (view === "toolSkins")
    return [
      ...common,
      textColumn("acquisition", m.acquisition(), 320, (record) =>
        "acquisitionHints" in record ? displayValues(record.acquisitionHints) : null,
      ),
    ];
  const memberships = indexMembership(groups, (group) => group.componentIds);
  const complete = groups.every((entry) => entry.componentIds !== null);
  return [
    ...common,
    textColumn("category", m.category(), 160, (row) =>
      "classificationTags" in row ? row.classificationTags.at(-1)?.label : null,
    ),
    textColumn("colors", m.color(), 144, (record) =>
      "styles" in record ? displayValues(record.colors) : null,
    ),
    textColumn("materialTags", m.material(), 144, (record) =>
      "styles" in record ? displayValues(record.materialTags) : null,
    ),
    textColumn("styles", m.style(), 144, (record) =>
      "styles" in record ? displayValues(record.styles) : null,
    ),
    {
      id: "outfits",
      header: m.belongs_to_outfit(),
      width: 240,
      cell: (record) => (
        <MemberLinks groups={memberships.get(record.id) ?? []} complete={complete} />
      ),
    },
  ];
}
