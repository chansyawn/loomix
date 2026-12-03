import { relatedItemLocation } from "@/features/omnidex/entry-location";
import { GameplayRelationItem } from "@/features/entry-relations/gameplay-relation-item";
import { qualityNames } from "@/features/omnidex/quality";
import type { DyeFlower } from "@loomix/schema/website-views/tools/hair-dyeing/model";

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
