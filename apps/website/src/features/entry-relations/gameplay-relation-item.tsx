import { m } from "@/paraglide/messages.js";
import type { LinkComponentProps } from "@tanstack/react-router";
import type { ReactElement } from "react";
import { Item, ItemActions } from "@/ui/components/item";
import { cn } from "@/ui/lib/utils";
import { EntryLink, textLinkClass } from "./links";
import { ResourceImage } from "@/features/resources/resource-image";
import { rarityBackgrounds, rarityNames, RarityThumbnail } from "@/features/omnidex/display/rarity";

type RelationItemMedia = string | null | ReactElement;

export type RelationGridEntry = Pick<
  RelationItemContentProps,
  "name" | "media" | "thumbnailSize" | "rarity" | "metric"
> & {
  key: number;
  group?: { id: number; label: string | null } | null;
  aliases?: string[];
  destination?: LinkComponentProps<"a">;
  quantity?: number;
};

type RelationItemContentProps = {
  name: string;
  media?: RelationItemMedia;
  thumbnailSize?: "default" | "wide";
  note?: string;
  metric?: { value: number; label: string };
  rarity?: number | null;
  showRarity?: boolean;
};

const labelClasses = {
  default: "line-clamp-2 text-sm/4 wrap-anywhere",
  inline: "truncate",
  table: "text-sm/4.5 text-pretty wrap-anywhere whitespace-normal hyphens-auto",
  "table-link": "text-sm/5 wrap-anywhere whitespace-normal hyphens-auto",
};

const thumbnailClasses = {
  default: "size-8",
  inline: "size-6",
  table: "size-10",
  "table-link": "size-7",
};

export function GameplayRelationItem({
  destination,
  variant = "default",
  trailing,
  quantity,
  ...contentProps
}: RelationItemContentProps & {
  destination?: LinkComponentProps<"a">;
  variant?: keyof typeof labelClasses;
  trailing?: ReactElement;
  quantity?: number;
}) {
  const content = (
    <>
      <RelationItemContent {...contentProps} layout={variant} />
      {quantity !== undefined && <RelationQuantity value={quantity} />}
    </>
  );
  if (variant === "default" && !trailing) {
    return (
      <Item
        size="xs"
        variant="muted"
        render={destination && <EntryLink {...destination} className="group/relation-link" />}
        className="h-full min-w-0 flex-nowrap"
      >
        {content}
      </Item>
    );
  }

  const inlineClass =
    "inline-flex min-h-8 max-w-full min-w-0 items-center gap-1.5 text-sm/6 whitespace-nowrap";
  const mainClass =
    variant === "table"
      ? "flex min-w-0 items-center gap-2.5 rounded-md @max-lg:gap-1.5"
      : variant === "inline" || variant === "table-link"
        ? cn(inlineClass, "rounded-md")
        : "flex min-h-8 min-w-0 flex-1 items-center gap-2 rounded-md";
  const main = destination ? (
    <EntryLink
      {...destination}
      className={cn(
        mainClass,
        (contentProps.media === undefined || variant === "table-link") && textLinkClass,
        "group/relation-link outline-none focus-visible:ring-2 focus-visible:ring-ring",
      )}
    >
      {content}
    </EntryLink>
  ) : (
    <div className={mainClass}>{content}</div>
  );

  if (!trailing) return main;
  const row = (
    <>
      {main}
      <ItemActions className="max-w-1/2 min-w-0 shrink-0">{trailing}</ItemActions>
    </>
  );
  return variant === "default" ? (
    <Item size="xs" variant="muted" className="h-full min-w-0 flex-nowrap">
      {row}
    </Item>
  ) : (
    <div className={inlineClass}>{row}</div>
  );
}

export function RelationQuantity({ value }: { value: number }) {
  const label = `×${value}`;
  return (
    <span className="shrink-0 text-xs font-medium whitespace-nowrap tabular-nums" title={label}>
      {label}
    </span>
  );
}

export function RelationItemContent({
  name,
  media,
  thumbnailSize = "default",
  note,
  metric,
  rarity,
  showRarity,
  layout,
}: RelationItemContentProps & { layout: keyof typeof labelClasses }) {
  const wide = thumbnailSize === "wide";
  const size = wide ? (layout === "default" ? "h-8 w-16" : "h-6 w-12") : thumbnailClasses[layout];
  const image =
    typeof media === "string" || media === null ? (
      <ResourceImage image={media} alt="" variant="thumbnail" className="aspect-auto size-full" />
    ) : (
      media
    );
  const rarityName = rarity == null ? undefined : rarityNames[rarity]();
  const rarityLabel = rarityName ? m.rarity_label({ rarity: rarityName }) : undefined;
  const label = (
    <span
      className={cn(
        "min-w-0 flex-1",
        layout === "default" && (note || metric) ? "text-sm/4 wrap-anywhere" : labelClasses[layout],
      )}
      title={[name, note, rarityLabel].filter(Boolean).join(" · ")}
    >
      <span
        className={cn(
          "group-hover/relation-link:text-link group-hover/relation-link:underline group-focus-visible/relation-link:text-link",
          layout === "table" && "font-heading font-semibold",
        )}
      >
        {name}
      </span>
      {showRarity && rarity != null && (
        <span
          aria-hidden="true"
          className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground"
        >
          <span
            className="size-1.75 shrink-0 rounded-full"
            style={{ background: rarityBackgrounds[rarity] }}
          />
          {rarityName}
        </span>
      )}
      {note && (
        <>
          {" "}
          <span className={cn("text-xs text-muted-foreground", layout === "default" && "block")}>
            {note}
          </span>
        </>
      )}
    </span>
  );
  return (
    <>
      {media !== undefined &&
        (!wide && rarity !== undefined && layout === "table" ? (
          <span
            aria-hidden="true"
            className={cn("relative isolate grid shrink-0 place-items-center", size)}
          >
            <span className="item-display-base" data-rarity={rarity} />
            <span className="relative grid size-9 place-items-center">{image}</span>
          </span>
        ) : !wide && rarity !== undefined && layout !== "table-link" ? (
          <RarityThumbnail rarity={rarity} className={cn(size, "p-0.5")}>
            {image}
          </RarityThumbnail>
        ) : (
          <span
            aria-hidden="true"
            className={cn("grid shrink-0 place-items-center overflow-hidden rounded-md", size)}
          >
            {image}
          </span>
        ))}
      {label}
      {metric && (
        <span
          className="ml-auto shrink-0 text-sm text-muted-foreground tabular-nums"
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
