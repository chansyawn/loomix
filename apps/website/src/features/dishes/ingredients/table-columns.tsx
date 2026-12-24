import { m } from "@/paraglide/messages.js";
import { omnidexNameColumn } from "@/features/omnidex/table-columns";
import { numericColumn, textListColumn } from "@/features/wiki-pages/list-page/table-columns";
import type { ListColumn } from "@/features/wiki-pages/list-page/table-columns";
import { ingredientLeafTags } from "./model";
import type { IngredientBrowseData, IngredientListRow } from "./model";

export function ingredientTableColumns(
  data?: IngredientBrowseData,
): ListColumn<IngredientListRow>[] {
  return [
    omnidexNameColumn<IngredientListRow>({ header: m.ingredients(), sortableRarity: false }),
    numericColumn(
      "recipes",
      m.related_dishes(),
      "attribute",
      (item) => data?.recipeCounts.get(item.id) ?? 0,
    ),
    ...(
      [
        ["ingredientCategories", m.category()],
        ["ingredientColors", m.color()],
        ["ingredientQualities", m.ingredient_quality()],
      ] as const
    ).map(([group, label]) =>
      textListColumn<IngredientListRow>(
        group,
        label,
        "attribute",
        (item) =>
          data &&
          ingredientLeafTags(data, item.id)
            .filter((tag) => tag.group === group)
            .map((tag) => tag.name),
      ),
    ),
  ];
}
