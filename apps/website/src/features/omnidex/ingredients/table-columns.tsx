import type { IngredientItem } from "../data/entry";
import { catalogNameColumn, qualityColumn } from "../table-columns";
import { categoryNames } from "../category";
import { textColumn } from "@/features/wiki-pages/list-page/table-columns";
import type { ListColumn } from "@/features/wiki-pages/list-page/table-columns";
import { ingredientLeafTags } from "./model";
import type { IngredientsData } from "./model";

export function ingredientTableColumns(data?: IngredientsData): ListColumn<IngredientItem>[] {
  return [
    catalogNameColumn<IngredientItem>("食材"),
    textColumn("catalogCategory", "类别", 100, (item) => categoryNames[item.catalogCategory]),
    textColumn("classification", "分类", 128, (item) => item.classification),
    textColumn(
      "tags",
      "食材标签",
      320,
      (item) =>
        data &&
        ingredientLeafTags(data, item.id)
          .map((tag) => tag.name)
          .join("、"),
    ),
    textColumn(
      "recipes",
      "关联菜肴数",
      128,
      (item) => data && (data.dishesByItemId.get(item.id)?.length ?? 0),
      { sortable: true },
    ),
    qualityColumn(false),
  ];
}
