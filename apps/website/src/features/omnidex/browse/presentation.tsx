import { itemDisplayPresentation } from "../item-display-card";
import { recordColumns } from "../table-columns";
import { textColumn } from "@/features/wiki-pages/list-page/table-columns";
import { categoryNames, type CatalogEntryRow } from "../data/catalog";

export const catalogListPresentation = {
  toolbar: { title: "全部", searchLabel: "搜索物品名称", placeholder: "搜索物品名称或拼音…" },
  ...itemDisplayPresentation(),
};

export function catalogColumns() {
  return [
    ...recordColumns<CatalogEntryRow>(),
    textColumn<CatalogEntryRow>("id", "编号", 112, (record) => record.id),
    textColumn<CatalogEntryRow>(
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
      textColumn<CatalogEntryRow>(key, label, 160, (record) => record[key].join("，")),
    ),
    textColumn<CatalogEntryRow>("description", "介绍", 320, (record) => record.description),
  ];
}
