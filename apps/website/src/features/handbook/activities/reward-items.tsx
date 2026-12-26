import type { GatheringGroup } from "@loomix/schema/website-resources";
import { GameplayRelationItem } from "@/features/entry-relations/gameplay-relation-item";
import { formatProbability } from "@/features/localization/probability";
import { itemLocation } from "@/features/omnidex/entry-location";
import { cardFaceMedia } from "@/features/resources/card-face-image";
import { cn } from "@/ui/lib/utils";

export function RewardItems({
  items,
  itemId,
  close,
  showProbability = true,
}: {
  items: readonly GatheringGroup["rewards"][number][];
  itemId?: number;
  close?: () => void;
  showProbability?: boolean;
}) {
  return (
    <ul
      className={cn(
        "-mx-2.5 grid min-w-0",
        items.length > 1 && "gap-x-1 @2xs:grid-cols-2 @min-[29rem]:grid-cols-3",
      )}
    >
      {items.map((reward) => {
        const current = reward.id === itemId;
        return (
          <li
            key={`${reward.id}:${reward.quantity}`}
            data-current={current || undefined}
            className="min-w-0 rounded-lg data-current:bg-(--control-selected)"
          >
            <GameplayRelationItem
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
              destination={{
                ...itemLocation(reward),
                onClick: (event) => {
                  if (!close || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
                    return;
                  if (current) event.preventDefault();
                  close();
                },
              }}
            />
          </li>
        );
      })}
    </ul>
  );
}
