import { m } from "@/paraglide/messages.js";
import { relatedItemLocation } from "@/features/omnidex/entry-location";
import { cardFaceMedia } from "@/features/resources/card-face-image";
import { GameplayRelationItem, type RelationLayout } from "./gameplay-relation-item";
import type { RewardItem, RewardAmount } from "./reward-data";
import { rewardTitleForms } from "./reward-title";

function displayLabel(kind: RewardItem["displayKind"]) {
  if (kind === "titlePrefix") return m.title_prefix();
  if (kind === "titleSuffix") return m.title_suffix();
  if (kind === "title") return m.player_title();
}

export function RewardLink({
  item,
  quantity,
  note,
  layout,
  linked = true,
}: {
  item: RewardItem;
  quantity?: number;
  note?: string;
  layout?: RelationLayout;
  linked?: boolean;
}) {
  return (
    <GameplayRelationItem
      itemId={item.id}
      layout={layout}
      lines="all"
      name={item.displayKind?.startsWith("title") ? rewardTitleForms(item.name) : item.name}
      media={cardFaceMedia(item.image, item.card?.face)}
      rarity={item.rarity}
      quantity={quantity}
      note={note ?? displayLabel(item.displayKind)}
      destination={linked ? relatedItemLocation(item) : undefined}
    />
  );
}

export function Rewards({ entries }: { entries: RewardAmount[] }) {
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2">
      {entries.map(({ item, quantity }) => (
        <RewardLink key={item.id} item={item} quantity={quantity} layout="inline" />
      ))}
    </div>
  );
}
