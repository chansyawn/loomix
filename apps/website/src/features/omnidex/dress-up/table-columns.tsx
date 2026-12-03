import { textColumn } from "@/features/wiki-pages/list-page/table-columns";
import { formatNeighborOutfitBodyTypes } from "../neighbor-outfit/presentation";
import { recordColumns } from "../table-columns";
import type { DressUpRow } from "./data";
import type { View } from "./search";

export function dressUpTableColumns(view: View) {
  if (view === "outfits")
    return recordColumns<DressUpRow>(
      textColumn(
        "members",
        "成员数量",
        128,
        (row) => ("componentIds" in row ? row.componentIds?.length : null),
        { sortable: true },
      ),
    );
  if (view === "toolSkins") return recordColumns<DressUpRow>();
  const category = textColumn<DressUpRow>(
    "category",
    view === "neighborOutfit" ? "部位" : "分类",
    112,
    (row) => ("category" in row ? row.category : null),
  );
  if (view === "neighborOutfit")
    return recordColumns(
      category,
      textColumn("bodyTypes", "可用体型", 176, (row) =>
        "bodyTypes" in row ? formatNeighborOutfitBodyTypes(row.bodyTypes) : null,
      ),
    );
  return recordColumns(category);
}
