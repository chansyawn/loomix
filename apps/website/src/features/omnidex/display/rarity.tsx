import { m } from "@/paraglide/messages.js";
import type { ReactNode } from "react";
import { cn } from "@/ui/lib/utils";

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
// 物品缩略图的稀有度底色，奇迹稀有度使用彩虹渐变。
const rarityTints = [
  "#CBCAC6",
  "#83B4BA",
  "#9F84A5",
  "#D3A63C",
  "radial-gradient(circle at center, #F4E9C2 0%, #F4E9C2 28%, transparent 72%), conic-gradient(from 24deg, #B8D1ED, #E2C7E8, #F3E7B7, #E9C9BA, #B8E1D6, #B8D1ED)",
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

// 稀有度底色缩略图容器，尺寸与圆角由调用方通过 className 决定。
export function RarityThumbnail({
  rarity,
  className,
  children,
}: {
  rarity: number | null;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid shrink-0 place-items-center overflow-hidden rounded-[25%] bg-muted *:max-h-full *:max-w-full",
        className,
      )}
      style={{ background: rarity === null ? undefined : rarityTints[rarity] }}
    >
      {children}
    </span>
  );
}

export function RarityBar({ rarity, className }: { rarity: number | null; className?: string }) {
  if (rarity === null) return null;
  return (
    <span
      role="img"
      aria-label={m.rarity_label({ rarity: rarityNames[rarity]() })}
      className={cn("pointer-events-none absolute inset-x-0 bottom-0 z-10 h-1", className)}
      style={{ background: rarityBackgrounds[rarity] }}
    />
  );
}
