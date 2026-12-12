import { m } from "@/paraglide/messages.js";
import type { ReactNode } from "react";
import { cn } from "cn";
import { Badge } from "@/ui/components/badge";
import prismaticMarker from "@/assets/quality-markers/prismatic.svg";
import MarkerStar from "@/assets/quality-markers/star.svg?react";

export const qualityNames = [
  m.label_rarity_common,
  m.label_rarity_fine,
  m.label_rarity_rare,
  m.label_rarity_excellent,
  m.label_rarity_miracle,
];
export const qualityBackgrounds = [
  "var(--quality-common)",
  "var(--quality-fine)",
  "var(--quality-rare)",
  "var(--quality-excellent)",
  "var(--quality-miracle)",
];
// 物品缩略图的品阶底色，奇迹品阶使用彩虹渐变。
export const qualityThumbnailBackgrounds = [
  "#CBCAC6",
  "#83B4BA",
  "#9F84A5",
  "#D3A63C",
  "radial-gradient(circle at center, #F4E9C2 0%, #F4E9C2 28%, transparent 72%), conic-gradient(from 24deg, #B8D1ED, #E2C7E8, #F3E7B7, #E9C9BA, #B8E1D6, #B8D1ED)",
];
const markerFills = ["#a49e87", "#83b4ba", "#9d84a3", "#debe4a", "#a49e87"];

export function QualityMarker({ quality }: { quality: number }) {
  const fill = markerFills[quality];
  if (!fill) return null;

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 33 54"
      width="33"
      height="54"
      className="h-9 w-auto shrink-0"
    >
      <rect x="1" y="1" width="31" height="52" rx="15" fill={fill} />
      {quality === 4 && (
        <image href={prismaticMarker} width="33" height="54" preserveAspectRatio="none" />
      )}
      <MarkerStar x="6.5" y="17.4" width="20" height="19" transform="rotate(-14.2 16.5 26.9)" />
    </svg>
  );
}

// 品阶底色缩略图容器，尺寸与圆角由调用方通过 className 决定。
export function QualityThumbnail({
  quality,
  className,
  children,
}: {
  quality: number;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn("grid shrink-0 place-items-center overflow-hidden rounded-xl", className)}
      style={{ background: qualityThumbnailBackgrounds[quality] }}
    >
      {children}
    </span>
  );
}

export function QualityBadge({ quality }: { quality: number | null }) {
  if (quality === null) return null;
  return (
    <Badge variant="ghost">
      <span className="size-1.5 rounded-full" style={{ background: qualityBackgrounds[quality] }} />
      {qualityNames[quality]()}
    </Badge>
  );
}

export function QualityBar({ quality, className }: { quality: number | null; className?: string }) {
  if (quality === null) return null;
  return (
    <span
      role="img"
      aria-label={m.rarity_label({ rarity: qualityNames[quality]() })}
      className={cn("pointer-events-none absolute inset-x-0 bottom-0 z-10 h-1", className)}
      style={{ background: qualityBackgrounds[quality] }}
    />
  );
}
