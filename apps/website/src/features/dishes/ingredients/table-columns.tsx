import { m } from "@/paraglide/messages.js";
import { omnidexNameColumn } from "@/features/omnidex/table-columns";
import { numericColumn, textColumn } from "@/features/wiki-pages/list-page/table-columns";
import type { ListColumn } from "@/features/wiki-pages/list-page/table-columns";
import { ingredientLeafTags } from "./model";
import type { IngredientBrowseData, IngredientListRow } from "./model";

export function ingredientTableColumns(
  data?: IngredientBrowseData,
): ListColumn<IngredientListRow>[] {
  return [
    omnidexNameColumn<IngredientListRow>(m.ingredients()),
    ...(
      [
        ["ingredientCategories", m.category()],
        ["ingredientColors", m.color()],
        ["ingredientQualities", m.ingredient_quality()],
      ] as const
    ).map(([group, label]) =>
      textColumn<IngredientListRow>(
        group,
        label,
        176,
        (item) =>
          data &&
          ingredientLeafTags(data, item.id)
            .filter((tag) => tag.group === group)
            .map((tag) => tag.name)
            .join(m.list_separator()),
      ),
    ),
    numericColumn(
      "recipes",
      m.related_dishes(),
      168,
      (item) => data?.recipeCounts.get(item.id) ?? 0,
    ),
  ];
}
