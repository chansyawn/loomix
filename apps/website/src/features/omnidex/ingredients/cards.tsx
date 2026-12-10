import type { IngredientItem } from "../data/entry";
import { ItemDisplayCard } from "../item-display-card";
import { ingredientLeafTags } from "./model";
import type { IngredientBrowseData } from "./model";

export function IngredientCard({
  item,
  data,
}: {
  item: IngredientItem;
  data: IngredientBrowseData;
}) {
  const tags = ingredientLeafTags(data, item.id);
  const subtitle = [
    tags.map((tag) => tag.name).join(" · ") || "食材",
    `${data.recipeCounts.get(item.id) ?? 0} 道关联菜肴`,
  ].join(" · ");
  return <ItemDisplayCard item={item} subtitle={subtitle} />;
}
