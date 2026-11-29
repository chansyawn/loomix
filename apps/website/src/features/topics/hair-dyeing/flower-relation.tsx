import { relatedItemLocation } from "@/features/omnidex/entry-location";
import { GameplayRelationItem } from "@/features/omnidex/gameplay-relation-item";
import { qualityNames } from "@/features/omnidex/quality";
import type { DyeFlower } from "./model";

export function FlowerRelation({
  flower,
  variant = "inline",
  linkToDetail = true,
}: {
  flower: DyeFlower;
  variant?: "inline" | "thumbnail";
  linkToDetail?: boolean;
}) {
  return (
    <GameplayRelationItem
      name={flower.name}
      image={flower.image}
      note={flower.quality === null ? "品阶未提供" : qualityNames[flower.quality]}
      labelClassName="font-normal"
      destination={linkToDetail ? relatedItemLocation(flower) : undefined}
      variant={variant}
    />
  );
}
