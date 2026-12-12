import { m } from "@/paraglide/messages.js";
import { itemDisplayPresentation } from "../item-display-card";
import { recordColumns } from "../table-columns";
import { textColumn } from "@/features/wiki-pages/list-page/table-columns";
import { categoryNames } from "../data/catalog";
import type { CatalogBrowseRow } from "./data";

export function catalogListPresentation() {
  return {
    toolbar: {
      title: m.scope_all(),
      searchLabel: m.item_search_name(),
      placeholder: m.item_query_placeholder(),
    },
    ...itemDisplayPresentation(),
  };
}

export function catalogColumns() {
  return [
    ...recordColumns<CatalogBrowseRow>(),
    textColumn<CatalogBrowseRow>("id", m.entry_number(), 112, (record) => record.id),
    textColumn<CatalogBrowseRow>(
      "category",
      m.category(),
      100,
      (record) => categoryNames[record.category],
    ),
    ...(
      [
        ["colors", m.color()],
        ["materials", m.material()],
        ["styles", m.art_style()],
      ] as const
    ).map(([key, label]) =>
      textColumn<CatalogBrowseRow>(key, label, 160, (record) =>
        record[key].map(({ label }) => label).join(" / "),
      ),
    ),
    textColumn<CatalogBrowseRow>("description", m.intro(), 320, (record) => record.description),
  ];
}
