import { Link, type LinkComponentProps } from "@tanstack/react-router";
import { use, type ReactElement, type ReactNode } from "react";
import { Item, ItemActions } from "@/ui/components/item";
import { cn } from "@/ui/lib/utils";
import { RelationLinkState } from "@/features/entry-relations/relation-link-state";
import { ResourceImage } from "@/features/resources/resource-image";
import { qualityNames } from "@/features/omnidex/quality";

type RelationItemMedia = string | null | ReactElement;

type RelationItemContentProps = {
  name: string;
  media?: RelationItemMedia;
  thumbnailSize?: "default" | "wide";
  note?: string;
  quality?: number | null;
};

const labelClasses = {
  default: "line-clamp-2 text-sm/4 wrap-anywhere",
  inline: "truncate",
  navigation: "wrap-anywhere",
};

const thumbnailClasses = {
  default: "size-8 rounded-lg p-0.5",
  inline: "size-6 rounded-md",
  navigation: "size-6 rounded-md",
  wide: "h-8 w-16 rounded-md",
};

const thumbnailQualityBackgrounds = [
  "#CBCAC6",
  "#83B4BA",
  "#9F84A5",
  "#D3A63C",
  "radial-gradient(circle at center, #F4E9C2 0%, #F4E9C2 28%, transparent 72%), conic-gradient(from 24deg, #B8D1ED, #E2C7E8, #F3E7B7, #E9C9BA, #B8E1D6, #B8D1ED)",
];

export function GameplayRelationItem({
  destination,
  variant = "default",
  trailing,
  ...contentProps
}: RelationItemContentProps & {
  destination?: LinkComponentProps<"a">;
  variant?: "default" | "inline";
  trailing?: ReactNode;
}) {
  const state = use(RelationLinkState);
  const link = destination && { ...destination, state: state ?? destination.state };
  const hasTrailing = trailing != null && typeof trailing !== "boolean";
  const content = <RelationItemContent {...contentProps} layout={variant} />;
  const inlineClass =
    "inline-flex min-h-8 max-w-full min-w-0 items-center gap-1.5 text-sm/6 whitespace-nowrap";
  const mainClass =
    variant === "inline"
      ? cn(inlineClass, hasTrailing && "shrink rounded-md")
      : "flex min-h-8 min-w-0 flex-1 items-center gap-2 rounded-md";
  const main = link ? (
    <Link
      {...link}
      className={cn(
        mainClass,
        "group/relation-link outline-none focus-visible:ring-2 focus-visible:ring-ring",
      )}
    >
      {content}
    </Link>
  ) : (
    <div className={mainClass}>{content}</div>
  );

  const trailingContent = hasTrailing ? (
    <ItemActions className="max-w-1/2 min-w-0 shrink-0">{trailing}</ItemActions>
  ) : null;

  if (variant === "inline") {
    return hasTrailing ? (
      <div className={inlineClass}>
        {main}
        {trailingContent}
      </div>
    ) : (
      main
    );
  }

  return (
    <Item
      size="xs"
      variant="muted"
      render={hasTrailing || !link ? undefined : <Link {...link} className="group/relation-link" />}
      className={cn("min-w-0 flex-nowrap", hasTrailing && "h-full")}
    >
      {hasTrailing ? (
        <>
          {main}
          {trailingContent}
        </>
      ) : (
        content
      )}
    </Item>
  );
}

export function RelationQuantity({ value }: { value: number }) {
  const label = `×${value}`;
  return (
    <span className="min-w-0 truncate text-xs font-medium tabular-nums" title={label}>
      {label}
    </span>
  );
}

export function RelationItemContent({
  name,
  media,
  thumbnailSize = "default",
  note,
  quality,
  layout,
}: RelationItemContentProps & { layout: keyof typeof labelClasses }) {
  const qualityBackground = quality == null ? undefined : thumbnailQualityBackgrounds[quality];
  const qualityName = quality == null ? undefined : qualityNames[quality];
  const qualityLabel = qualityName ? `品阶：${qualityName}` : undefined;
  const label = (
    <span
      className={cn("min-w-0 flex-1 font-normal", labelClasses[layout])}
      title={note ? `${name} ${note}` : name}
    >
      <span className="group-hover/relation-link:underline">{name}</span>
      {note && (
        <>
          {" "}
          <span className="text-xs text-muted-foreground">{note}</span>
        </>
      )}
    </span>
  );
  return (
    <>
      {media !== undefined && (
        <div
          aria-hidden="true"
          title={qualityLabel}
          className={cn(
            "grid shrink-0 place-items-center overflow-hidden [&_svg]:pointer-events-none",
            thumbnailClasses[thumbnailSize === "default" ? layout : thumbnailSize],
          )}
          style={qualityBackground ? { background: qualityBackground } : undefined}
        >
          {typeof media === "string" || media === null ? (
            <ResourceImage image={media} alt="" variant="thumbnail" className="size-full" />
          ) : (
            media
          )}
        </div>
      )}
      {label}
      {qualityLabel && <span className="sr-only">{qualityLabel}</span>}
    </>
  );
}
