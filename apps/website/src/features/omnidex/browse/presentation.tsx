import { BookOpenIcon, GiftIcon, ListOrderedIcon } from "lucide-react";
import { m } from "@/paraglide/messages.js";
import { omnidexTabLabels } from "../list-navigation";
import { areaLoadColumn } from "../display/area-load";
import { itemDisplayPresentation } from "../display/item-display-card";
import { omnidexNameColumn } from "../table-columns";
import { textColumn, textListColumn } from "@/features/wiki-pages/list-page/table-columns";
import { sortOptions } from "./search";
import { itemKindLabels } from "./kinds";
import type { OmnidexBrowseRow } from "./data";

export function omnidexTabs() {
  return [
    { value: "items" as const, label: omnidexTabLabels.items(), icon: <BookOpenIcon /> },
    { value: "collections" as const, label: omnidexTabLabels.collections(), icon: <GiftIcon /> },
    {
      value: "categories" as const,
      label: omnidexTabLabels.categories(),
      icon: <ListOrderedIcon />,
    },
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
    areaLoadColumn<OmnidexBrowseRow>(),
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
