import { m } from "@/paraglide/messages.js";
import { relatedItemLocation } from "@/features/omnidex/entry-location";
import { GameplayRelationItem } from "@/features/entry-relations/gameplay-relation-item";
import { rarityNames } from "@/features/omnidex/rarity";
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
      media={flower.image}
      note={flower.rarity === null ? m.missing_rarity() : rarityNames[flower.rarity]()}
      destination={linkToDetail ? relatedItemLocation(flower) : undefined}
      variant="inline"
    />
  );
}
