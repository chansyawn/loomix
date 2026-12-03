import { textColumn } from "@/features/wiki-pages/list-page/table-columns";
import { recordColumns } from "../table-columns";
import type { DishItem, DishSeries } from "./model";
import { dishUnlockLabel } from "./presentation";
import type { DishView } from "./search";

export type DishesRow = DishItem | DishSeries;

export function dishesTableColumns(view: DishView) {
  if (view === "series")
    return recordColumns<DishesRow>(
      textColumn(
        "members",
        "成员数量",
        128,
        (row) => ("dishIds" in row ? row.dishIds?.length : null),
        { sortable: true },
      ),
    );
  return recordColumns<DishesRow>(
    textColumn("difficulty", "难度", 112, (row) => ("difficulty" in row ? row.difficulty : null)),
    textColumn("cookware", "炊具", 120, (row) => ("difficulty" in row ? row.cookware : null)),
    textColumn("tastes", "口味", 112, (row) =>
      "difficulty" in row ? row.tastes?.join("、") : null,
    ),
    {
      ...textColumn<DishesRow>("unlockCondition", "解锁条件", 240, (row) =>
        "difficulty" in row ? dishUnlockLabel(row) : null,
      ),
      value: (row) =>
        "difficulty" in row && row.unlockCondition !== undefined ? dishUnlockLabel(row) : null,
    },
  );
}
