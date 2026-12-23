import { m } from "@/paraglide/messages.js";
import type { LinkComponentProps } from "@tanstack/react-router";
import type { ReactElement } from "react";
import { Item, ItemActions } from "@/ui/components/item";
import { OverflowText, OverflowTooltip } from "@/ui/components/overflow-text";
import { cn } from "@/ui/lib/utils";
import { EntryLink, linkPressProps } from "./links";
import { ResourceImage } from "@/features/resources/resource-image";
import { RarityDot, rarityNames } from "@/features/omnidex/display/rarity";

type RelationItemMedia = string | null | ReactElement;

type RelationItemContentProps = {
  name: string;
  media?: RelationItemMedia;
  thumbnailSize?: "default" | "wide";
  note?: string;
  metric?: { value: number; label: string };
  rarity?: number | null;
  showRarity?: boolean;
  lines?: 1 | 2;
};

const thumbnailClasses = {
  default: "size-8",
  inline: "size-6.5",
  table: "size-10",
  "table-link": "size-6",
  popover: "size-7",
};

export function GameplayRelationItem({
  destination,
  variant = "default",
  trailing,
  quantity,
  ...contentProps
}: RelationItemContentProps & {
  destination?: LinkComponentProps<"a">;
  variant?: keyof typeof thumbnailClasses;
  trailing?: ReactElement;
  quantity?: number;
}) {
  const content = (
    <>
      <RelationItemContent {...contentProps} layout={variant} />
      {quantity !== undefined && <RelationQuantity value={quantity} />}
    </>
  );
  if (variant === "default") {
    const item = (
      <Item
        size="xs"
        render={
          destination && (
            <EntryLink {...linkPressProps} {...destination} className="group/relation-link" />
          )
        }
        className="h-full min-w-0 flex-1 flex-nowrap"
      >
        {content}
      </Item>
    );
    const main =
      destination && !contentProps.note && !contentProps.metric ? (
        <OverflowTooltip>{item}</OverflowTooltip>
      ) : (
        item
      );
    if (!trailing) return main;
    return (
      <div className="flex h-full min-w-0 items-center gap-2 pe-2">
        {main}
        <ItemActions className="max-w-1/2 min-w-0 shrink-0">{trailing}</ItemActions>
      </div>
    );
  }

  const inlineClass = "inline-flex min-h-8 max-w-full min-w-0 items-center gap-1.5";
  const mainClass = {
    table: "flex min-w-0 items-center gap-2.5 rounded-md @max-lg:gap-1.5",
    inline: cn(inlineClass, "rounded-md wrap-anywhere"),
    "table-link": "flex min-h-6 w-fit max-w-full min-w-0 items-center gap-1.5 rounded-md",
    popover: "flex h-full w-full min-w-0 items-center gap-2 rounded-md p-1",
  }[variant];
  const link = destination && (
    <EntryLink
      {...linkPressProps}
      {...destination}
      className={cn(
        mainClass,
        "group/relation-link focus-visible:control-focus",
        variant === "popover"
          ? "control-row text-link"
          : contentProps.media === undefined
            ? "inline-link"
            : (variant === "table-link" || variant === "inline") &&
              "text-link hover:text-foreground pressed:text-foreground",
      )}
    >
      {content}
    </EntryLink>
  );
  const main = !link ? (
    <div className={mainClass}>{content}</div>
  ) : variant === "popover" || (variant === "inline" && !contentProps.lines) ? (
    link
  ) : (
    <OverflowTooltip>{link}</OverflowTooltip>
  );

  if (!trailing) return main;
  return (
    <div className={inlineClass}>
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
}: Pick<RelationItemContentProps, "media" | "thumbnailSize" | "rarity"> & {
  layout: keyof typeof thumbnailClasses;
}) {
  if (media === undefined) return null;
  const wide = thumbnailSize === "wide";
  const table = layout === "table" || layout === "table-link";
  const backing = !wide && rarity !== undefined && (layout === "default" || layout === "table");
  const size = wide ? (layout === "default" ? "h-8 w-16" : "h-6 w-12") : thumbnailClasses[layout];
  return (
    <span
      aria-hidden="true"
      className={cn("relative isolate grid shrink-0 place-items-center", size)}
    >
      {backing && <span className="item-display-base" data-rarity={rarity} />}
      <span className={cn("relative grid size-full place-items-center", backing && "p-0.5")}>
        {typeof media === "string" || media === null ? (
          <ResourceImage
            image={media}
            alt=""
            variant={table || wide ? "thumbnail" : "sticker"}
            className={cn("aspect-auto size-full", wide && "card-photo-mask")}
          />
        ) : (
          media
        )}
      </span>
    </span>
  );
}

function RelationItemContent({
  name,
  media,
  thumbnailSize = "default",
  note,
  metric,
  rarity,
  showRarity,
  lines,
  layout,
}: RelationItemContentProps & { layout: keyof typeof thumbnailClasses }) {
  const rarityName = rarity == null ? undefined : rarityNames[rarity]();
  const rarityLabel = rarityName ? m.rarity_label({ rarity: rarityName }) : undefined;
  const nameClass =
    layout === "table" || layout === "default"
      ? "group-hover/relation-link:text-link group-focus-visible/relation-link:text-link"
      : undefined;
  const clamped =
    layout === "table" || layout === "table-link" || (layout === "default" && !note && !metric);
  const label = (
    <>
      <span className={cn(nameClass, layout === "table" && "text-balance")}>
        {clamped ? <OverflowText lines={lines}>{name}</OverflowText> : name}
      </span>
      {showRarity && rarity != null && (
        <span
          aria-hidden="true"
          className="flex items-center gap-1.5 type-caption text-muted-foreground"
        >
          <RarityDot rarity={rarity} />
          {rarityName && <OverflowText lines={1}>{rarityName}</OverflowText>}
        </span>
      )}
      {note && (
        <>
          {" "}
          <span
            className={cn(
              "type-caption text-muted-foreground",
              (layout === "default" || layout === "popover" || layout === "table") && "block",
            )}
          >
            {layout === "table" ? <OverflowText lines={1}>{note}</OverflowText> : note}
          </span>
        </>
      )}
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
          "min-w-0 flex-1",
          layout === "table" ? "type-name" : "type-body",
          layout === "default" && "wrap-anywhere",
          layout === "popover" && "wrap-anywhere hyphens-auto whitespace-normal",
        )}
      >
        {layout === "inline" && lines ? (
          <OverflowText lines={lines} fullText={note ? `${name} · ${note}` : name}>
            {label}
          </OverflowText>
        ) : (
          label
        )}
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
      {rarityLabel && <span className="sr-only">{rarityLabel}</span>}
    </>
  );
}
