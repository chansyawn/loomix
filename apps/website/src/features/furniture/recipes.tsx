import { m } from "@/paraglide/messages.js";
import { relatedItemLocation } from "@/features/omnidex/entry-location";
import {
  GameplayRelationItem,
  RelationQuantity,
} from "@/features/entry-relations/gameplay-relation-item";
import { cardFaceMedia } from "@/features/resources/card-face-image";
import type { FurnitureDetail } from "./detail";

type Recipe = Extract<FurnitureDetail, { kind: "item" }>["recipes"][number];

export function FurnitureRecipes({ recipes }: { recipes: Recipe[] }) {
  return (
    <ul className="grid min-w-0 gap-4">
      {recipes.map(({ id, name, craftingMaterials, craftingMaterialsIncomplete }) => (
        <li key={id} className="grid min-w-0 gap-2">
          {recipes.length > 1 && <h3 className="text-sm font-medium">{name}</h3>}
          {craftingMaterials === null ? (
            <p className="text-sm text-muted-foreground">{m.materials_unconfirmed()}</p>
          ) : craftingMaterials.length > 0 ? (
            <ul
              aria-label={m.crafting_materials()}
              className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,12rem),1fr))] gap-2"
            >
              {craftingMaterials.map(({ item, itemId, quantity }) => {
                const destination = relatedItemLocation(item);
                return (
                  <li key={itemId} className="min-w-0">
                    <GameplayRelationItem
                      name={item.name}
                      media={cardFaceMedia(item.image, item.card?.face)}
                      trailing={<RelationQuantity value={quantity} />}
                      note={destination ? undefined : m.no_entry()}
                      destination={destination}
                    />
                  </li>
                );
              })}
            </ul>
          ) : craftingMaterialsIncomplete ? null : (
            <p className="text-sm text-muted-foreground">{m.no_materials()}</p>
          )}
          {craftingMaterialsIncomplete && (
            <p className="text-sm text-muted-foreground">{m.materials_incomplete()}</p>
          )}
        </li>
      ))}
    </ul>
  );
}
