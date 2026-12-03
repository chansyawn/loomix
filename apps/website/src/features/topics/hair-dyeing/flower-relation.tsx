import { relatedItemLocation } from "@/features/omnidex/entry-location";
import { GameplayRelationItem } from "@/ui/business/gameplay-relation-item";
import { qualityNames } from "@/ui/business/quality";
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
      note={flower.quality === null ? "品阶未提供" : qualityNames[flower.quality]}
      destination={linkToDetail ? relatedItemLocation(flower) : undefined}
      variant="inline"
    />
  );
}
