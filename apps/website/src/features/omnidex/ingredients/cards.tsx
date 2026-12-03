import type { IngredientItem } from "../data/entry";
import { ItemDisplayCard } from "../item-display-card";
import type { IngredientsData } from "./model";

export function IngredientCard({ item, data }: { item: IngredientItem; data: IngredientsData }) {
  const subtitle = `${data.dishesByItemId.get(item.id)?.length ?? 0} 道关联菜肴`;
  return <ItemDisplayCard item={item} subtitle={subtitle} />;
}
