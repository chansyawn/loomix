import { hintLabels } from "@/features/omnidex/acquisition-hints";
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
import type { ClothingOutfit } from "./model";
import { formatNeighborOutfitBodyTypes } from "./neighbor-outfit/presentation";
import type { View } from "./search";
import type { ClothingRow } from "./data";

export function clothingTableColumns(
  view: View,
  groups: ClothingOutfit[] = [],
  members?: ResourceState<CollectionMembers>,
): ListColumn<ClothingRow>[] {
  const name = omnidexNameColumn<ClothingRow>();
  if (view === "outfits")
    return [
      name,
      memberCountColumn((row) => ("componentIds" in row ? row.componentIds?.length : null)),
      collectionMembersColumn("clothing", members),
    ];
  if (view === "appearances")
    return [
      name,
      textListColumn("category", m.category(), "relation", (row) =>
        "classificationTags" in row ? row.classificationTags : null,
      ),
      textColumn("description", m.label_description(), "long", (row) => row.description),
    ];
  if (view === "neighborOutfit")
    return [
      name,
      textColumn("category", m.outfit_slot(), "attribute", (row) =>
        "slotName" in row ? row.slotName : null,
      ),
      textColumn("bodyTypes", m.body_types(), "relation", (row) =>
        "bodyTypes" in row ? formatNeighborOutfitBodyTypes(row.bodyTypes) : null,
      ),
      numericColumn("price", m.purchase_offer(), "relation", (row) =>
        "priceLabel" in row ? row.priceLabel : null,
      ),
    ];
  if (view === "toolSkins")
    return [
      name,
      textListColumn("acquisition", m.acquisition(), "long", (row) =>
        "acquisitionHints" in row ? hintLabels(row.acquisitionHints) : null,
      ),
    ];
  return [
    name,
    textColumn("category", m.category(), "attribute", (row) =>
      "classificationTags" in row ? row.classificationTags.at(-1)?.label : null,
    ),
    textListColumn("colors", m.color(), "attribute", (row) =>
      "colors" in row ? row.colors : null,
    ),
    textListColumn("materialTags", m.material(), "attribute", (row) =>
      "materialTags" in row ? row.materialTags : null,
    ),
    textListColumn("styles", m.style(), "attribute", (row) =>
      "styles" in row ? row.styles : null,
    ),
    membershipColumn("clothing", groups, (group) => group.componentIds),
  ];
}
