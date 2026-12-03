import { textColumn } from "@/features/wiki-pages/list-page/table-columns";
import { recordColumns } from "../table-columns";
import type { FurnitureItem, FurnitureSet } from "./model";
import type { View } from "./search";

export type FurnitureRow = FurnitureItem | FurnitureSet;

export function furnitureTableColumns(view: View) {
  if (view === "sets")
    return recordColumns<FurnitureRow>(
      textColumn(
        "members",
        "成员数量",
        128,
        (row) => ("componentIds" in row ? row.componentIds?.length : null),
        { sortable: true },
      ),
    );
  return recordColumns<FurnitureRow>(
    textColumn("category", "分类", 112, (row) => ("category" in row ? row.category : null)),
    textColumn("type", "家具类型", 160, (row) =>
      "category" in row ? row.furnitureCategory : null,
    ),
    textColumn("size", "尺寸", 112, (row) => ("category" in row ? row.size : null)),
  );
}
