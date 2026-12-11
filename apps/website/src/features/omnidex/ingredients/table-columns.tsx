import { catalogNameColumn } from "../table-columns";
import { textColumn } from "@/features/wiki-pages/list-page/table-columns";
import type { ListColumn } from "@/features/wiki-pages/list-page/table-columns";
import { ingredientLeafTags } from "./model";
import type { IngredientBrowseData, IngredientListRow } from "./model";

export function ingredientTableColumns(
  data?: IngredientBrowseData,
): ListColumn<IngredientListRow>[] {
  return [
    catalogNameColumn<IngredientListRow>("食材"),
    textColumn(
      "tags",
      "标签",
      320,
      (item) =>
        data &&
        ingredientLeafTags(data, item.id)
          .map((tag) => tag.name)
          .join("、"),
    ),
    textColumn("recipes", "关联菜肴", 128, (item) => data?.recipeCounts.get(item.id) ?? 0),
  ];
}
