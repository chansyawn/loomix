import { useId } from "react";
import {
  displayBaseCorner,
  displayBaseOutline,
} from "@/features/wiki-pages/list-page/display-base";

const prismaticBaseLavender = "#a9b0f1";
const prismaticBaseRim = "#aeb8e7";
const prismaticBaseStops = [
  [0.08, "#ead1d3"],
  [0.32, "#f0dbd0"],
  [0.47, "#f9edd3"],
  [0.65, "#f9edd3"],
  [0.9, "#b0e4f3"],
] as const;
const prismaticHighlight = "#f3e7be";
const prismaticStops = [
  [0.34, "#6a82f1"],
  [0.42, "#7890ed"],
  [0.51, "#a9b7d8"],
  [0.59, "#d7dcc7"],
  [0.69, "#b0d8d3"],
  [0.79, "#92d1e5"],
  [0.87, "#aac8e8"],
  [1, "#debee7"],
] as const;

export function PrismaticBaseLayers() {
  const gradientId = useId();
  const baseGradientId = `${gradientId}-base`;
  const baseLavenderId = `${gradientId}-base-lavender`;
  const baseRimId = `${gradientId}-base-rim`;
  const highlightId = `${gradientId}-highlight`;

  return (
    <>
      <defs>
        <linearGradient
          id={baseGradientId}
          gradientUnits="userSpaceOnUse"
          x1="32"
          y1="58"
          x2="157"
          y2="174"
        >
          {prismaticBaseStops.map(([offset, color]) => (
            <stop key={offset} offset={offset} stopColor={color} />
          ))}
        </linearGradient>
        <radialGradient
          id={baseLavenderId}
          gradientUnits="userSpaceOnUse"
          gradientTransform="translate(42 10) rotate(-25) scale(102 64)"
          cx="0"
          cy="0"
          r="1"
        >
          <stop offset=".25" stopColor={prismaticBaseLavender} />
          <stop offset=".55" stopColor={prismaticBaseLavender} stopOpacity=".68" />
          <stop offset=".82" stopColor={prismaticBaseLavender} stopOpacity=".2" />
          <stop offset="1" stopColor={prismaticBaseLavender} stopOpacity="0" />
        </radialGradient>
        <radialGradient
          id={baseRimId}
          gradientUnits="userSpaceOnUse"
          gradientTransform="translate(239 25) scale(62 58)"
          cx="0"
          cy="0"
          r="1"
        >
          <stop offset=".2" stopColor={prismaticBaseRim} stopOpacity=".7" />
          <stop offset=".65" stopColor={prismaticBaseRim} stopOpacity=".35" />
          <stop offset="1" stopColor={prismaticBaseRim} stopOpacity="0" />
        </radialGradient>
        <linearGradient
          id={gradientId}
          gradientUnits="userSpaceOnUse"
          x1="122"
          y1="143"
          x2="194"
          y2="175"
        >
          {prismaticStops.map(([offset, color]) => (
            <stop key={offset} offset={offset} stopColor={color} />
          ))}
        </linearGradient>
        <radialGradient
          id={highlightId}
          gradientUnits="userSpaceOnUse"
          gradientTransform="translate(187 117) rotate(-50) scale(26 9)"
          cx="0"
          cy="0"
          r="1"
        >
          <stop offset=".45" stopColor={prismaticHighlight} stopOpacity=".75" />
          <stop offset=".7" stopColor={prismaticHighlight} stopOpacity=".3" />
          <stop offset="1" stopColor={prismaticHighlight} stopOpacity="0" />
        </radialGradient>
      </defs>
      <g opacity=".9">
        <path d={displayBaseOutline} fill={`url(#${baseGradientId})`} />
        <path d={displayBaseOutline} fill={`url(#${baseLavenderId})`} />
        <path d={displayBaseOutline} fill={`url(#${baseRimId})`} />
      </g>
      <path d={displayBaseCorner} fill={`url(#${gradientId})`} />
      <path d={displayBaseCorner} fill={`url(#${highlightId})`} />
    </>
  );
}
