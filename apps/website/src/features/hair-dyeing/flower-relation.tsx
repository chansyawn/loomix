import { relatedItemLocation } from "@/features/omnidex/entry-location";
import { GameplayRelationItem } from "@/features/entry-relations/gameplay-relation-item";
import { ResourceImage } from "@/features/resources/resource-image";
import type { DyeFlower } from "./model";

export function FlowerRelation({
  flower,
  detailed = false,
}: {
  flower: DyeFlower;
  detailed?: boolean;
}) {
  return (
    <GameplayRelationItem
      name={flower.name}
      rarity={flower.rarity}
      showRarity={detailed}
      media={
        detailed ? (
          <ResourceImage image={flower.image} variant="sticker" alt="" className="size-full" />
        ) : (
          flower.image
        )
      }
      destination={relatedItemLocation(flower)}
      variant={detailed ? "table" : "inline"}
    />
  );
}
