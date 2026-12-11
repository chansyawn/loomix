import { itemDisplayPresentation } from "../item-display-card";
import { recordColumns } from "../table-columns";
import { textColumn } from "@/features/wiki-pages/list-page/table-columns";
import { categoryNames } from "../data/catalog";
import type { CatalogBrowseRow } from "./data";

export const catalogListPresentation = {
  toolbar: { title: "全部", searchLabel: "搜索物品名称", placeholder: "搜索物品名称或拼音…" },
  ...itemDisplayPresentation(),
};

export function catalogColumns() {
  return [
    ...recordColumns<CatalogBrowseRow>(),
    textColumn<CatalogBrowseRow>("id", "编号", 112, (record) => record.id),
    textColumn<CatalogBrowseRow>(
      "category",
      "类别",
      100,
      (record) => categoryNames[record.category],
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
