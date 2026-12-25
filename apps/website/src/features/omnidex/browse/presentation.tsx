import { BookOpenIcon, GiftIcon } from "lucide-react";
import { m } from "@/paraglide/messages.js";
import { itemDisplayPresentation } from "../display/item-display-card";
import { omnidexNameColumn } from "../table-columns";
import { textColumn, textListColumn } from "@/features/wiki-pages/list-page/table-columns";
import { sortOptions } from "./search";
import { itemKindLabels } from "./kinds";
import type { OmnidexBrowseRow } from "./data";

export function omnidexTabs() {
  return [
    { value: "items" as const, label: m.nav_all_items(), icon: <BookOpenIcon /> },
    { value: "rewards" as const, label: m.collection_rewards(), icon: <GiftIcon /> },
  ];
}
export function omnidexListPresentation() {
  return {
    title: m.nav_omnidex(),
    searchLabel: m.item_search_name(),
    options: sortOptions(),
    ...itemDisplayPresentation(),
  };
}

export function omnidexColumns() {
  return [
    omnidexNameColumn<OmnidexBrowseRow>(),
    textColumn<OmnidexBrowseRow>("kind", m.type(), "attribute", (record) =>
      itemKindLabels[record.kind](),
    ),
    ...(
      [
        ["colors", m.color()],
        ["materialTags", m.material()],
        ["styles", m.style()],
      ] as const
    ).map(([key, label]) =>
      textListColumn<OmnidexBrowseRow>(key, label, "attribute", (record) => record[key]),
    ),
  ];
}
