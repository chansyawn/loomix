import { m } from "@/paraglide/messages.js";
import type { LinkComponentProps } from "@tanstack/react-router";
import type { ReactElement } from "react";
import { Item, ItemActions } from "@/ui/components/item";
import { OverflowText, OverflowTooltip } from "@/ui/components/overflow-text";
import { cn } from "@/ui/lib/utils";
import { EntryLink } from "./links";
import { ItemSticker } from "@/features/omnidex/display/item-sticker";
import { ResourceImage } from "@/features/resources/resource-image";
import { rarityNames } from "@/features/omnidex/display/rarity";

const thumbnailSizes = {
  primary: "[--relation-thumbnail:--spacing(10)]",
  row: "[--relation-thumbnail:--spacing(8)]",
  inline: "[--relation-thumbnail:--spacing(6)]",
};

export type RelationLayout = keyof typeof thumbnailSizes;
type RelationLines = 1 | 2 | "all";

type RelationContentProps = {
  name: string;
  itemId?: number;
  media?: string | null | ReactElement;
  thumbnailSize?: "default" | "wide";
  note?: string;
  quantity?: number;
  rarity?: number | null;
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
    lineLimit ?? (layout === "primary" || (layout === "row" && !props.note) ? 2 : "all");
  const content = (
    <RelationContent {...props} layout={layout} lines={lines} linked={!!destination} />
  );
  const thumbnailLayout =
    layout === "primary" && props.thumbnailSize === "wide" ? "inline" : layout;
  const thumbnail = props.media !== undefined && thumbnailSizes[thumbnailLayout];
  const className = cn(
    "min-w-0 items-center rounded-md",
    thumbnail,
    layout === "inline"
      ? "inline-flex min-h-6 w-fit max-w-full gap-1.5 wrap-anywhere"
      : "flex gap-2.5 @max-lg:gap-1.5",
  );
  const entry =
    layout === "row" ? (
      <Item
        size="xs"
        render={destination && <EntryLink {...destination} />}
        className={cn("h-full min-w-0 flex-1 flex-nowrap", thumbnail, destination && "group")}
      >
        {content}
      </Item>
    ) : destination ? (
      <EntryLink {...destination} className={cn(className, "group focus-visible:control-focus")}>
        {content}
      </EntryLink>
    ) : (
      <span className={className}>{content}</span>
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
  itemId,
  media,
  thumbnailSize,
  rarity,
  layout,
  linked,
}: Pick<RelationContentProps, "itemId" | "media" | "thumbnailSize" | "rarity"> & {
  layout: RelationLayout;
  linked: boolean;
}) {
  if (media === undefined) return null;
  if (thumbnailSize === "wide") {
    return (
      <span
        aria-hidden="true"
        className={cn(
          "grid aspect-2/1 h-(--relation-thumbnail) shrink-0 place-items-center",
          linked && "artwork-lift",
        )}
      >
        {typeof media === "string" || media === null ? (
          <ResourceImage
            image={media}
            alt=""
            variant="thumbnail"
            className="aspect-auto size-full photo-mask"
          />
        ) : (
          media
        )}
      </span>
    );
  }
  return (
    <ItemSticker
      item={{ id: itemId, image: media, rarity }}
      interactive={linked}
      variant={layout === "row" ? "sticker" : "thumbnail"}
      className="size-(--relation-thumbnail)"
    />
  );
}

function RelationContent({
  name,
  itemId,
  media,
  thumbnailSize,
  note,
  quantity,
  rarity,
  layout,
  lines,
  linked,
}: RelationContentProps & { layout: RelationLayout; lines: RelationLines; linked: boolean }) {
  const rarityName = rarity == null ? undefined : rarityNames[rarity]();
  const inline = layout === "inline";
  const caption =
    note ?? (layout === "primary" && thumbnailSize === "wide" ? rarityName : undefined);
  const description = caption && (
    <span
      data-slot="relation-note"
      aria-hidden={note === undefined}
      className={cn(
        "type-caption text-muted-foreground tabular-nums",
        !inline && "block",
        inline && lines === "all" && "inline-block max-w-full",
      )}
    >
      {layout === "primary" && lines !== "all" ? (
        <OverflowText lines={1}>{caption}</OverflowText>
      ) : (
        caption
      )}
    </span>
  );
  const label = (
    <>
      {linked ? (
        <span className={cn("link-label", media === undefined && "link-underline")}>{name}</span>
      ) : (
        name
      )}
      {inline && note && <> {description}</>}
    </>
  );
  return (
    <>
      <RelationThumbnail
        itemId={itemId}
        media={media}
        thumbnailSize={thumbnailSize}
        rarity={rarity}
        layout={layout}
        linked={linked}
      />
      <span
        data-slot="relation-name"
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
        {!inline && description}
      </span>
      {quantity !== undefined && <RelationQuantity value={quantity} />}
      {rarityName && <span className="sr-only">{m.rarity_label({ rarity: rarityName })}</span>}
    </>
  );
}
