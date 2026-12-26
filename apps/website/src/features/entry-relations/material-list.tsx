import type { IngredientItem } from "@/features/omnidex/data/entry";
import { relatedItemLocation } from "@/features/omnidex/entry-location";
import { cardFaceMedia } from "@/features/resources/card-face-image";
import { GameplayRelationItem } from "./gameplay-relation-item";
import { relationGrid } from "./grid";

type Material = Pick<IngredientItem, "id" | "name" | "rarity" | "image" | "browsable" | "card">;

export function MaterialList({
  label,
  materials,
}: {
  label: string;
  materials: readonly { item: Material; quantity: number }[];
}) {
  return (
    <ul aria-label={label} className={relationGrid.standard}>
      {materials.map(({ item, quantity }) => (
        <li key={item.id} className="min-w-0">
          <GameplayRelationItem
            itemId={item.id}
            name={item.name}
            rarity={item.rarity}
            media={cardFaceMedia(item.image, item.card?.face)}
            quantity={quantity}
            destination={relatedItemLocation(item)}
          />
        </li>
      ))}
    </ul>
  );
}
