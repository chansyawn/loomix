import { m } from "@/paraglide/messages.js";
import { getLocale } from "@/paraglide/runtime.js";
import { GameplayRelationItem } from "@/features/entry-relations/gameplay-relation-item";
import { cardFaceMedia } from "@/features/resources/card-face-image";
import type { DetailSection } from "@/features/wiki-pages/detail-page/detail-page";
import { textField, type DetailField } from "@/features/wiki-pages/detail-page/field-model";
import { giftBoxRewardsAnchor, omnidexEntryLocation, relatedItemLocation } from "../entry-location";
import type { GiftBoxDetail, GiftBoxRelation } from "./gift-boxes";
import { omnidexRelationEntry } from "./relation-fields";

function formatProbability(probability: number) {
  return probability.toLocaleString(getLocale(), { style: "percent", maximumFractionDigits: 2 });
}

export function giftBoxRewardsSection({ rewards }: GiftBoxDetail): DetailSection {
  return {
    id: giftBoxRewardsAnchor,
    title: m.gift_box_rewards(),
    layout: "wideUses",
    relations: rewards.map((reward) => ({
      key: reward.id,
      name: reward.name,
      aliases: reward.aliases,
      content: (
        <GameplayRelationItem
          name={reward.name}
          media={cardFaceMedia(reward.image, reward.card?.face)}
          rarity={reward.rarity}
          quantity={reward.quantity}
          note={formatProbability(reward.probability)}
          destination={relatedItemLocation(reward)}
        />
      ),
    })),
  };
}

export function sourceGiftBoxFields(boxes?: readonly GiftBoxRelation[]): DetailField[] {
  if (!boxes?.length) return [];
  return [
    {
      kind: "entries",
      label: m.source_gift_boxes(),
      wide: true,
      value: boxes.map((box) => ({
        ...omnidexRelationEntry(box),
        note: m.gift_box_probability({ value: formatProbability(box.probability) }),
        destination: { ...omnidexEntryLocation(box), hash: giftBoxRewardsAnchor },
      })),
    },
  ];
}

const winLabels = {
  fish: m.hangout_win_fish,
  insect: m.hangout_win_insect,
  beach: m.hangout_win_beach,
};

export function giftBoxAcquisitionFields({ sources }: GiftBoxDetail): DetailField[] {
  const fields: DetailField[] = [];
  const games: string[] = [];
  for (const source of sources) {
    switch (source.kind) {
      case "hangoutWin":
        games.push(winLabels[source.activity]());
        break;
      case "hangoutTreasure":
        games.push(m.hangout_treasure());
        break;
      case "visitorGift":
        fields.push(textField(m.visitor_sent_gift(), source.name));
        break;
      case "otherBox":
        fields.push(textField(m.source_gift_boxes(), source.name));
        break;
      case "shop":
        fields.push(textField(m.nav_shops(), source.name));
        break;
    }
  }
  if (games.length)
    fields.push({ kind: "textList", label: m.hangout_games(), value: games, separator: " ·" });
  return fields;
}
