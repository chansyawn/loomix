import { itemDisplayPresentation } from "../item-display-card";
import { recordColumns } from "../table-columns";
import { textColumn } from "@/features/wiki-pages/list-page/table-columns";
import { categoryNames, type CatalogEntryRow } from "../data/catalog";

export const catalogListPresentation = {
  toolbar: { title: "全部", searchLabel: "搜索物品名称", placeholder: "搜索物品名称或拼音…" },
  ...itemDisplayPresentation(),
};

export function catalogColumns() {
  return recordColumns<CatalogEntryRow>(
    textColumn("category", "类别", 100, (record) => categoryNames[record.category]),
    textColumn("classification", "分类", 128, ({ record }) =>
      "category" in record ? record.category : null,
    ),
  );
}
