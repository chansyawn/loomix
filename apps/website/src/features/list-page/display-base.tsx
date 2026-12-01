import type { ReactNode } from "react";

export const displayBaseOutline =
  "M10 76C10 42 32 18 66 11C93 5 127 8 157 9C185 10 209 21 222 41C229 52 233 64 233 76C233 87 230 97 225 106C214 126 189 138 159 141L122 143H109C76 144 43 137 27 120C16 109 10 94 10 76Z";
export const displayBaseCorner =
  "M122 143C150 135 183 107 225 106C214 126 189 138 159 141L122 143Z";

export function DisplayBaseTint({
  fill,
  cornerOpacity = 0.66,
}: {
  fill: string;
  cornerOpacity?: number;
}) {
  return (
    <>
      <path
        d="M27 120C56 92 87 73 126 65C162 57 200 62 233 76C233 87 230 97 225 106C214 126 189 138 159 141L122 143H109C76 144 43 137 27 120Z"
        fill={fill}
        fillOpacity=".15"
      />
      <path d={displayBaseCorner} fill={fill} fillOpacity={cornerOpacity} />
    </>
  );
}

export function DisplayBase({ children }: { children?: ReactNode }) {
  return (
    <svg
      viewBox="0 0 240 150"
      aria-hidden="true"
      className="absolute inset-x-[6%] bottom-[6%] w-[88%]"
    >
      <path d={displayBaseOutline} fill="var(--muted)" />
      {children ?? <DisplayBaseTint fill="var(--border)" />}
    </svg>
  );
}
