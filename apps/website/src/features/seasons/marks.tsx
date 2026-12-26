import type { ReactNode } from "react";
import { EntryLink, TagLink } from "@/features/entry-relations/links";
import { ResourceImage } from "@/features/resources/resource-image";
import { captionedCardGrid } from "@/features/wiki-pages/list-page/card-styles";
import { cn } from "@/ui/lib/utils";
import { markLocation } from "./search";
import type { SeasonTagged } from "./relations";

const captionedPositions = {
  portrait: "inset-x-0 top-3 mx-auto max-w-28",
  series: "inset-x-[9%] top-1.5",
  photo: "inset-x-1 top-1",
  // 16:9 照片等高居中于 2:1 图位，实际宽度为图位的 8/9。
  photo16x9: "inset-x-0 top-1 mx-auto w-8/9 px-1",
};

const markPositions = {
  ...captionedPositions,
  list: "inset-x-0 top-1 mx-auto max-w-26",
  member: "inset-x-0 top-1 mx-auto max-w-22",
  table: "-inset-s-1.5 -top-1.5 max-w-full",
};

export function SeasonTags({ themeSeasons }: SeasonTagged) {
  if (!themeSeasons?.length) return null;
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      {themeSeasons.map((mark) => (
        <TagLink key={mark.id} name={mark.name} destination={markLocation(mark)} />
      ))}
    </span>
  );
}

export function SeasonMarked({
  themeSeasons,
  children,
  layout,
  itemId,
}: SeasonTagged & { children: ReactNode; layout: keyof typeof markPositions; itemId?: number }) {
  if (!themeSeasons?.length) return children;
  return (
    <div className={cn("relative min-w-0", layout in captionedPositions && captionedCardGrid)}>
      {children}
      <div className={cn("pointer-events-none absolute flex flex-wrap", markPositions[layout])}>
        <SeasonIcons themeSeasons={themeSeasons} itemId={itemId} compact={layout === "table"} />
      </div>
    </div>
  );
}

export function SeasonIcons({
  themeSeasons,
  itemId,
  compact,
}: SeasonTagged & {
  itemId?: number;
  compact?: boolean;
}) {
  return themeSeasons?.map((mark) => (
    <EntryLink
      key={mark.id}
      {...markLocation(mark, itemId)}
      title={mark.name}
      aria-label={mark.name}
      className="group pointer-events-auto grid min-h-6 max-w-full min-w-6 place-items-center rounded-full focus-visible:control-focus"
    >
      {mark.image ? (
        <ResourceImage
          image={mark.image}
          variant="thumbnail"
          alt=""
          className={cn("artwork-lift", compact ? "size-4" : "size-5")}
        />
      ) : (
        <span className="max-w-full truncate px-1 type-caption link-label">{mark.name}</span>
      )}
    </EntryLink>
  ));
}
