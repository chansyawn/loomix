import { useId } from "react";

const qualityFills = ["#b2b1aa", "#83b4ba", "#b59abd", "#d3a436"] as const;
const basePath =
  "M10 76C10 42 32 18 66 11C93 5 127 8 157 9C185 10 209 21 222 41C229 52 233 64 233 76C233 87 230 97 225 106C214 126 189 138 159 141L122 143H109C76 144 43 137 27 120C16 109 10 94 10 76Z";
const cornerPath = "M122 143C150 135 183 107 225 106C214 126 189 138 159 141L122 143Z";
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

export function ItemDisplayBase({ quality }: { quality?: number | null }) {
  const gradientId = useId();
  const baseGradientId = `${gradientId}-base`;
  const baseLavenderId = `${gradientId}-base-lavender`;
  const baseRimId = `${gradientId}-base-rim`;
  const highlightId = `${gradientId}-highlight`;
  const prismatic = quality === 4;
  const solidFill =
    qualityFills[quality ?? -1] ?? (quality === undefined ? "var(--muted)" : "var(--border)");
  const accent = prismatic ? `url(#${gradientId})` : solidFill;

  return (
    <svg
      viewBox="0 0 240 150"
      aria-hidden="true"
      className="absolute inset-x-[6%] bottom-[6%] w-[88%]"
    >
      {prismatic ? (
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
      ) : null}
      <path d={basePath} fill="var(--muted)" />
      {prismatic ? (
        <g opacity=".9">
          <path d={basePath} fill={`url(#${baseGradientId})`} />
          <path d={basePath} fill={`url(#${baseLavenderId})`} />
          <path d={basePath} fill={`url(#${baseRimId})`} />
        </g>
      ) : (
        <path
          d="M27 120C56 92 87 73 126 65C162 57 200 62 233 76C233 87 230 97 225 106C214 126 189 138 159 141L122 143H109C76 144 43 137 27 120Z"
          fill={solidFill}
          fillOpacity=".15"
        />
      )}
      <path
        d={cornerPath}
        fill={accent}
        fillOpacity={prismatic ? 1 : quality === 3 ? 0.83 : 0.66}
      />
      {prismatic ? <path d={cornerPath} fill={`url(#${highlightId})`} /> : null}
    </svg>
  );
}
