import { cn } from "cn";
import { Badge } from "@/ui/components/badge";
import prismaticMarker from "@/assets/quality-markers/prismatic.svg";
import MarkerStar from "@/assets/quality-markers/star.svg?react";

export const qualityNames = ["普通", "优质", "珍稀", "特等", "奇迹"];
export const qualityBackgrounds = [
  "var(--quality-common)",
  "var(--quality-fine)",
  "var(--quality-rare)",
  "var(--quality-excellent)",
  "var(--quality-miracle)",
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

export function QualityBadge({ quality }: { quality: number | null }) {
  if (quality === null) return null;
  return (
    <Badge variant="ghost">
      <span className="size-1.5 rounded-full" style={{ background: qualityBackgrounds[quality] }} />
      {qualityNames[quality]}
    </Badge>
  );
}

export function QualityBar({ quality, className }: { quality: number | null; className?: string }) {
  if (quality === null) return null;
  return (
    <span
      role="img"
      aria-label={`品阶：${qualityNames[quality]}`}
      className={cn("pointer-events-none absolute inset-x-0 bottom-0 z-10 h-1", className)}
      style={{ background: qualityBackgrounds[quality] }}
    />
  );
}
