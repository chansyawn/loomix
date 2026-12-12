import { m } from "@/paraglide/messages.js";
import { itemDisplayPresentation } from "../item-display-card";
import { recordColumns } from "../table-columns";
import { textColumn } from "@/features/wiki-pages/list-page/table-columns";
import { categoryNames } from "../data/omnidex";
import type { OmnidexBrowseRow } from "./data";

export function omnidexListPresentation() {
  return {
    toolbar: {
      title: m.scope_all(),
      searchLabel: m.item_search_name(),
      placeholder: m.item_query_placeholder(),
    },
    ...itemDisplayPresentation(),
  };
}

export function omnidexColumns() {
  return [
    ...recordColumns<OmnidexBrowseRow>(),
    textColumn<OmnidexBrowseRow>("id", m.entry_number(), 112, (record) => record.id),
    textColumn<OmnidexBrowseRow>(
      "category",
      m.category(),
      100,
      (record) => categoryNames[record.category],
    ),
    ...(
      [
        ["colors", m.color()],
        ["materialTags", m.material()],
        ["styles", m.style()],
      ] as const
    ).map(([key, label]) =>
      textColumn<OmnidexBrowseRow>(key, label, 160, (record) =>
        record[key].map(({ label }) => label).join(" / "),
      ),
    ),
    textColumn<OmnidexBrowseRow>("description", m.intro(), 320, (record) => record.description),
  ];
}
