import { m } from "@/paraglide/messages.js";
import { ItemDisplayCard } from "@/features/omnidex/item-display-card";
import { ingredientLeafTags } from "./model";
import type { IngredientBrowseData, IngredientListRow } from "./model";

export function IngredientCard({
  item,
  data,
}: {
  item: IngredientListRow;
  data: IngredientBrowseData;
}) {
  const tags = ingredientLeafTags(data, item.id);
  const subtitle = [
    tags.map((tag) => tag.name).join(" · ") || m.ingredients(),
    m.related_dish_count({ count: data.recipeCounts.get(item.id) ?? 0 }),
  ].join(" · ");
  return <ItemDisplayCard item={item} subtitle={subtitle} />;
}
