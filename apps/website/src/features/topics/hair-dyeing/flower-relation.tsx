import { relatedItemLocation } from "@/features/omnidex/entry-location";
import { GameplayRelationItem } from "@/features/omnidex/gameplay-relation-item";
import { qualityNames } from "@/features/omnidex/quality";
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
      image={flower.image}
      note={flower.quality === null ? "品阶未提供" : qualityNames[flower.quality]}
      labelClassName="font-normal"
      destination={linkToDetail ? relatedItemLocation(flower) : undefined}
      variant="inline"
    />
  );
}
