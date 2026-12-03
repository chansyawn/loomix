import { textColumn } from "@/features/wiki-pages/list-page/table-columns";
import { recordColumns } from "../table-columns";
import type { PlantItem, PlantSeed, PlantSeries, PlantStock } from "./model";
import { plantHarvestCounts } from "./model";
import type { View } from "./search";

export type PlantsRow = PlantItem | PlantSeries | PlantSeed | PlantStock;

export function plantsTableColumns(view: View) {
  const harvest = textColumn<PlantsRow>(
    "harvest-count",
    "收获茬数",
    112,
    (row) =>
      plantHarvestCounts(row)
        .map((count) => `${count} 茬`)
        .join("、") || null,
    {
      sortable: true,
      applies: (row) => ("growth" in row ? row.growth.kind === "crop" : true),
    },
  );
  if (view === "seeds")
    return recordColumns<PlantsRow>(harvest).map((column) =>
      column.id === "quality" ? { ...column, sortable: false } : column,
    );
  const category = textColumn<PlantsRow>("category", "分类", 112, (row) => {
    if ("category" in row) return row.category;
    if ("stockCategory" in row) return row.stockCategory;
    return "summary" in row ? row.summary.categories.join("、") : null;
  });
  if (view === "series")
    return recordColumns(
      category,
      textColumn(
        "members",
        "成员数量",
        128,
        (row) => ("summary" in row && "plantIds" in row ? row.plantIds?.length : null),
        { sortable: true },
      ),
      harvest,
    );
  return view === "harvestablePlants" ? recordColumns(category) : recordColumns(category, harvest);
}
