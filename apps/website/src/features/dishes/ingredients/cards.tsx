import { cardSubtitle } from "@/features/omnidex/display/display-values";
import { m } from "@/paraglide/messages.js";
import { ItemDisplayCard } from "@/features/omnidex/display/item-display-card";
import { ingredientLeafTags } from "./model";
import type { IngredientBrowseData, IngredientListRow } from "./model";

export function IngredientCard({
  item,
  data,
  showCountFirst,
}: {
  item: IngredientListRow;
  data: IngredientBrowseData;
  showCountFirst: boolean;
}) {
  const tags = ingredientLeafTags(data, item.id).filter(
    (tag) => tag.group === "ingredientCategories",
  );
  const category = tags.map((tag) => tag.name).join(m.list_separator());
  const count = m.dish_count({ count: data.recipeCounts.get(item.id) ?? 0 });
  const subtitle = showCountFirst
    ? cardSubtitle([count, category])
    : cardSubtitle([category, count], "second");
  return <ItemDisplayCard item={item} subtitle={subtitle} />;
}
