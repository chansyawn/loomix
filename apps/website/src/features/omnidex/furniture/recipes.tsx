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
      {recipes.map(({ id, name, materials, materialsIncomplete }) => (
        <li key={id} className="grid min-w-0 gap-2">
          {recipes.length > 1 && <h3 className="text-sm font-medium">{name}</h3>}
          {materials === null ? (
            <p className="text-sm text-muted-foreground">材料信息未确认</p>
          ) : materials.length > 0 ? (
            <ul
              aria-label="制作材料"
              className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,12rem),1fr))] gap-2"
            >
              {materials.map(({ item, itemId, quantity }) => {
                const destination = relatedItemLocation(item);
                return (
                  <li key={itemId} className="min-w-0">
                    <GameplayRelationItem
                      name={item.name}
                      media={cardFaceMedia(item.image, item.card?.face)}
                      trailing={<RelationQuantity value={quantity} />}
                      note={destination ? undefined : "无图鉴详情"}
                      destination={destination}
                    />
                  </li>
                );
              })}
            </ul>
          ) : materialsIncomplete ? null : (
            <p className="text-sm text-muted-foreground">无需材料</p>
          )}
          {materialsIncomplete && <p className="text-sm text-muted-foreground">材料未完整收录</p>}
        </li>
      ))}
    </ul>
  );
}
