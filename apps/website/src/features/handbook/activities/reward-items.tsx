import type { GatheringGroup } from "@loomix/schema/website-resources";
import { GameplayRelationItem } from "@/features/entry-relations/gameplay-relation-item";
import { formatProbability } from "@/features/localization/probability";
import { itemLocation } from "@/features/omnidex/entry-location";
import { cardFaceMedia } from "@/features/resources/card-face-image";
import { cn } from "@/ui/lib/utils";

export function RewardItems({
  items,
  anchorFor,
  currentItem,
  showProbability = true,
}: {
  items: readonly GatheringGroup["rewards"][number][];
  anchorFor?: (itemId: number) => string;
  currentItem?: number;
  showProbability?: boolean;
}) {
  return (
    <ul
      className={cn(
        "-mx-2.5 grid min-w-0",
        items.length > 1 && "gap-x-1 @2xs:grid-cols-2 @min-[29rem]:grid-cols-3",
      )}
    >
      {items.map((reward) => (
        <li
          key={`${reward.id}:${reward.quantity}`}
          data-activity-anchor={anchorFor?.(reward.id)}
          className={cn("min-w-0 scroll-mt-2 rounded-lg", reward.id === currentItem && "bg-muted")}
        >
          <GameplayRelationItem
            itemId={reward.id}
            name={reward.name}
            media={cardFaceMedia(reward.image, reward.card?.face)}
            rarity={reward.rarity}
            quantity={reward.quantity}
            lines="all"
            note={
              showProbability && reward.probability !== null
                ? formatProbability(reward.probability)
                : undefined
            }
            destination={reward.id === currentItem ? undefined : itemLocation(reward)}
          />
        </li>
      ))}
    </ul>
  );
}
