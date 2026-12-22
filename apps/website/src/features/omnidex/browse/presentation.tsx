import { m } from "@/paraglide/messages.js";
import { itemDisplayPresentation } from "../display/item-display-card";
import { omnidexNameColumn } from "../table-columns";
import { textColumn, textListColumn } from "@/features/wiki-pages/list-page/table-columns";
import { itemKindLabels } from "./kinds";
import type { OmnidexBrowseRow } from "./data";

export function omnidexListPresentation() {
  return {
    toolbar: {
      title: m.scope_all(),
      searchLabel: m.item_search_name(),
    },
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
