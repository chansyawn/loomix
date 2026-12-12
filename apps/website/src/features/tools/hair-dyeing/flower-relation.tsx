import { m } from "@/paraglide/messages.js";
import { relatedItemLocation } from "@/features/omnidex/entry-location";
import { GameplayRelationItem } from "@/features/entry-relations/gameplay-relation-item";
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
      media={flower.image}
      note={flower.quality === null ? m.missing_quality() : qualityNames[flower.quality]()}
      destination={linkToDetail ? relatedItemLocation(flower) : undefined}
      variant="inline"
    />
  );
}
