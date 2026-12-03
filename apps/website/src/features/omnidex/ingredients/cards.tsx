import type { IngredientItem } from "@loomix/schema/website-views/omnidex/data/entry";
import { ItemDisplayCard } from "../item-display-card";
import { ingredientLeafTags } from "@loomix/schema/website-views/omnidex/ingredients/model";
import type { IngredientsListData } from "@loomix/schema/website-views/omnidex/ingredients/model";

export function IngredientCard({
  item,
  data,
}: {
  item: IngredientItem;
  data: IngredientsListData;
}) {
  const tags = ingredientLeafTags(data, item.id);
  const subtitle = [
    tags.map((tag) => tag.name).join(" · ") || "食材",
    `${data.dishCountsByItemId.get(item.id) ?? 0} 道关联菜肴`,
  ].join(" · ");
  return <ItemDisplayCard item={item} subtitle={subtitle} />;
}
