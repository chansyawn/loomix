import { relatedItemLocation } from "@/features/omnidex/entry-location";
import { GameplayRelationItem } from "@/features/entry-relations/gameplay-relation-item";
import type { DyeFlower } from "./model";

export function FlowerRelation({
  flower,
  linkToDetail = true,
}: {
  flower: DyeFlower;
  linkToDetail?: boolean;
}) {
  return (
    <GameplayRelationItem
      name={flower.name}
      rarity={flower.rarity}
      media={flower.image}
      destination={linkToDetail ? relatedItemLocation(flower) : undefined}
      variant="inline"
    />
  );
}
