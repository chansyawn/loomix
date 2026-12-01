import type { IngredientItem } from "../omnidex-view";
import { ItemDisplayCard } from "../omnidex/item-display-card";
import { ingredientLeafTags } from "./model";
import type { IngredientsData } from "./model";

export function IngredientCard({ item, data }: { item: IngredientItem; data: IngredientsData }) {
  const tags = ingredientLeafTags(data, item.id);
  const subtitle = [
    tags.map((tag) => tag.name).join(" · ") || "食材",
    `${data.dishesByItemId.get(item.id)?.length ?? 0} 道关联菜肴`,
  ].join(" · ");
  return <ItemDisplayCard item={item} subtitle={subtitle} />;
}
