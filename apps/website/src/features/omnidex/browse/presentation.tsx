import { m } from "@/paraglide/messages.js";
import { itemDisplayPresentation } from "../item-display-card";
import { recordColumns } from "../table-columns";
import { textColumn } from "@/features/wiki-pages/list-page/table-columns";
import { localizedLabel } from "@/features/localization/display-label";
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
    textColumn<CatalogBrowseRow>("id", "编号", 112, (record) => record.id),
    textColumn<CatalogBrowseRow>("category", "分类", 100, (record) =>
      localizedLabel(categoryNames[record.category]),
    ),
    ...(
      [
        ["colors", "颜色"],
        ["materials", "材质"],
        ["styles", "风格"],
      ] as const
    ).map(([key, label]) =>
      textColumn<CatalogBrowseRow>(key, label, 160, (record) => record[key].join("，")),
    ),
    textColumn<CatalogBrowseRow>("description", "介绍", 320, (record) => record.description),
  ];
}
