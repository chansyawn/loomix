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

export function RarityDot({ rarity }: { rarity: number }) {
  return (
    <span
      aria-hidden="true"
      className="size-2 shrink-0 rounded-full"
      style={{ background: rarityBackgrounds[rarity] }}
    />
  );
}
