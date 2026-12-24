import MarkerStar from "@/assets/rarity-markers/star.svg?react";
import { m } from "@/paraglide/messages.js";

export const rarityNames = [
  m.label_rarity_common,
  m.label_rarity_uncommon,
  m.label_rarity_rare,
  m.label_rarity_stellar,
  m.label_rarity_miracle,
];
const rarityBackgrounds = [
  "var(--rarity-common)",
  "var(--rarity-uncommon)",
  "var(--rarity-rare)",
  "var(--rarity-stellar)",
  "var(--rarity-miracle)",
];

export function RarityMarker({ rarity }: { rarity: number }) {
  return (
    <span
      aria-hidden="true"
      className="mt-[calc((1lh-1em)/2)] grid h-[1em] w-[0.6em] shrink-0 place-items-center self-start rounded-full"
      style={{ background: rarityBackgrounds[rarity] }}
    >
      <MarkerStar className="w-2/3 -rotate-14 mix-blend-multiply" />
    </span>
  );
}

export function RarityDot({ rarity }: { rarity: number | null }) {
  return (
    <span
      aria-hidden="true"
      className="size-2 shrink-0 rounded-full"
      style={{ background: rarity === null ? undefined : rarityBackgrounds[rarity] }}
    />
  );
}
