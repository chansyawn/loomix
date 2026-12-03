import type { IngredientItem } from "@loomix/schema/website-views/omnidex/data/entry";
import { catalogNameColumn } from "../table-columns";
import { textColumn } from "@/features/wiki-pages/list-page/table-columns";
import type { ListColumn } from "@/features/wiki-pages/list-page/table-columns";
import { ingredientLeafTags } from "@loomix/schema/website-views/omnidex/ingredients/model";
import type { IngredientsData } from "@loomix/schema/website-views/omnidex/ingredients/model";

export function ingredientTableColumns(data?: IngredientsData): ListColumn<IngredientItem>[] {
  return [
    catalogNameColumn<IngredientItem>("食材"),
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
    textColumn(
      "recipes",
      "关联菜肴",
      128,
      (item) => data?.dishesByItemId.get(item.id)?.length ?? 0,
    ),
  ];
}
