import type { GatheringGroup } from "@loomix/schema/website-resources";
import { GameplayRelationItem } from "@/features/entry-relations/gameplay-relation-item";
import { formatProbability } from "@/features/localization/probability";
import { itemLocation } from "@/features/omnidex/entry-location";
import { cardFaceMedia } from "@/features/resources/card-face-image";
import { cn } from "@/ui/lib/utils";

export function RewardItems({
  items,
  anchorFor,
  showProbability = true,
}: {
  items: readonly GatheringGroup["rewards"][number][];
  anchorFor?: (itemId: number) => string;
  showProbability?: boolean;
}) {
  return (
    <ul
      className={cn(
        "-mx-2.5 grid min-w-0",
        items.length > 1 && "gap-x-1 @2xs:grid-cols-2",
        items.length !== 4 && items.length > 2 && "@lg:grid-cols-3",
        // 目录出现会挤占正文宽度，等双栏和四项奖励都放得下时再排成一行。
        items.length === 4 && "@4xl/page:@2xl:grid-cols-4",
      )}
    >
      {items.map((reward) => (
        <li
          key={`${reward.id}:${reward.quantity}`}
          data-activity-anchor={anchorFor?.(reward.id)}
          className="min-w-0 scroll-mt-2 rounded-lg"
        >
          <GameplayRelationItem
            itemId={reward.id}
            name={
              reward.card?.kind === "inspoCard" ? (reward.aliases?.[0] ?? reward.name) : reward.name
            }
            media={cardFaceMedia(reward.image, reward.card?.face)}
            rarity={reward.rarity}
            quantity={reward.quantity}
            lines="all"
            note={
              showProbability && reward.probability !== null
                ? formatProbability(reward.probability)
                : undefined
            }
            destination={itemLocation(reward)}
          />
        </li>
      ))}
    </ul>
  );
}
