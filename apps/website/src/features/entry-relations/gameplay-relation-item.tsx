import { m } from "@/paraglide/messages.js";
import type { LinkComponentProps } from "@tanstack/react-router";
import type { ReactElement } from "react";
import { Item, ItemActions } from "@/ui/components/item";
import { OverflowText, OverflowTooltip } from "@/ui/components/overflow-text";
import { cn } from "@/ui/lib/utils";
import { EntryLink } from "./links";
import { ItemSticker } from "@/features/omnidex/display/item-sticker";
import { ResourceImage } from "@/features/resources/resource-image";
import { RarityDot, rarityNames } from "@/features/omnidex/display/rarity";

const thumbnailSizes = {
  primary: "size-10",
  row: "size-8",
  inline: "size-6",
};

type RelationLayout = keyof typeof thumbnailSizes;
type RelationLines = 1 | 2 | "all";

type RelationContentProps = {
  name: string;
  media?: string | null | ReactElement;
  thumbnailSize?: "default" | "wide";
  note?: string;
  metric?: { value: number; label: string };
  quantity?: number;
  rarity?: number | null;
  showRarity?: boolean;
};

type RelationItemProps = RelationContentProps & {
  layout?: RelationLayout;
  destination?: LinkComponentProps<"a">;
  lines?: RelationLines;
  trailing?: ReactElement;
};

export function GameplayRelationItem({
  destination,
  layout = "row",
  lines: lineLimit,
  trailing,
  ...props
}: RelationItemProps) {
  const lines =
    lineLimit ??
    (layout === "primary" || (layout === "row" && !props.note && !props.metric) ? 2 : "all");
  const content = (
    <RelationContent {...props} layout={layout} lines={lines} linked={!!destination} />
  );
  const className = cn(
    "min-w-0 items-center rounded-md",
    layout === "inline"
      ? "inline-flex min-h-6 w-fit max-w-full gap-1.5 wrap-anywhere"
      : "flex gap-2.5 @max-lg:gap-1.5",
  );
  const entry =
    layout === "row" ? (
      <Item
        size="xs"
        render={destination && <EntryLink {...destination} />}
        data-static-entry={!destination || undefined}
        className="h-full min-w-0 flex-1 flex-nowrap"
      >
        {content}
      </Item>
    ) : destination ? (
      <EntryLink {...destination} className={cn(className, "focus-visible:control-focus")}>
        {content}
      </EntryLink>
    ) : (
      <span data-static-entry="" className={className}>
        {content}
      </span>
    );
  const main = destination && lines !== "all" ? <OverflowTooltip>{entry}</OverflowTooltip> : entry;
  if (!trailing) return main;
  return (
    <div className={cn("flex min-w-0 items-center gap-2", layout === "row" && "h-full pe-2")}>
      {main}
      <ItemActions className="max-w-1/2 min-w-0 shrink-0">{trailing}</ItemActions>
    </div>
  );
}

export function RelationQuantity({ value }: { value: number }) {
  const label = `×${value}`;
  return (
    <span className="shrink-0 type-caption whitespace-nowrap tabular-nums" title={label}>
      {label}
    </span>
  );
}

function RelationThumbnail({
  media,
  thumbnailSize,
  rarity,
  layout,
}: Pick<RelationContentProps, "media" | "thumbnailSize" | "rarity"> & { layout: RelationLayout }) {
  if (media === undefined) return null;
  if (thumbnailSize === "wide") {
    return (
      <span
        aria-hidden="true"
        className={cn(
          "grid shrink-0 place-items-center",
          layout === "row" ? "h-8 w-16" : "h-6 w-12",
        )}
      >
        {typeof media === "string" || media === null ? (
          <ResourceImage
            image={media}
            alt=""
            variant="thumbnail"
            className="aspect-auto size-full card-photo-mask"
          />
        ) : (
          media
        )}
      </span>
    );
  }
  return (
    <ItemSticker
      item={{ image: media, rarity }}
      variant={layout === "row" ? "sticker" : "thumbnail"}
      className={thumbnailSizes[layout]}
    />
  );
}

function RelationContent({
  name,
  media,
  thumbnailSize,
  note,
  metric,
  quantity,
  rarity,
  showRarity,
  layout,
  lines,
  linked,
}: RelationContentProps & { layout: RelationLayout; lines: RelationLines; linked: boolean }) {
  const rarityName = rarity == null ? undefined : rarityNames[rarity]();
  const inline = layout === "inline";
  const description = note && (
    <span className={cn("type-caption text-muted-foreground", !inline && "block")}>
      {layout === "primary" && lines !== "all" ? (
        <OverflowText lines={1}>{note}</OverflowText>
      ) : (
        note
      )}
    </span>
  );
  const label = (
    <>
      {linked ? (
        <span className={cn("link-label", (inline || media === undefined) && "link-underline")}>
          {name}
        </span>
      ) : (
        name
      )}
      {inline && note && <> {description}</>}
    </>
  );
  return (
    <>
      <RelationThumbnail
        media={media}
        thumbnailSize={thumbnailSize}
        rarity={rarity}
        layout={layout}
      />
      <span
        className={cn(
          "min-w-0 flex-1 wrap-anywhere hyphens-auto whitespace-normal",
          layout === "primary" ? "type-name text-balance" : "type-body",
        )}
      >
        {lines === "all" ? (
          label
        ) : (
          <OverflowText lines={lines} fullText={inline && note ? `${name} · ${note}` : name}>
            {label}
          </OverflowText>
        )}
        {showRarity && rarity != null && rarityName && (
          <span
            aria-hidden="true"
            className="flex items-center gap-1.5 type-caption text-muted-foreground"
          >
            <RarityDot rarity={rarity} />
            {lines === "all" ? rarityName : <OverflowText lines={1}>{rarityName}</OverflowText>}
          </span>
        )}
        {!inline && description}
      </span>
      {metric && (
        <span
          className="ml-auto shrink-0 type-body text-muted-foreground tabular-nums"
          title={metric.label}
        >
          <span aria-hidden="true">{metric.value}</span>
          <span className="sr-only">{metric.label}</span>
        </span>
      )}
      {quantity !== undefined && <RelationQuantity value={quantity} />}
      {rarityName && <span className="sr-only">{m.rarity_label({ rarity: rarityName })}</span>}
    </>
  );
}
