import { Link, type LinkComponentProps } from "@tanstack/react-router";
import { ArrowUpRightIcon } from "lucide-react";
import type { ReactElement } from "react";
import { Item, ItemActions, ItemContent, ItemMedia } from "@/ui/components/item";
import { cn } from "@/ui/lib/utils";
import { useOmnidexOrigin } from "./navigation";
import { ResourceImage } from "@/ui/resource-image";

export function GameplayRelationItem({
  name,
  media,
  quantity,
  note,
  destination,
  variant = "default",
}: {
  name: string;
  media?: string | null | ReactElement;
  quantity?: number;
  note?: string;
  destination?: LinkComponentProps<"a">;
  variant?: "default" | "inline";
}) {
  const origin = useOmnidexOrigin();
  const link = destination ? { ...destination, state: { omnidexOrigin: origin } } : undefined;
  const quantityLabel = quantity === undefined ? undefined : `×${quantity}`;
  const inline = variant === "inline";
  const label = (
    <span
      className={cn(
        "min-w-0 flex-1 font-normal",
        inline ? "truncate" : "line-clamp-2 text-sm/4 wrap-anywhere",
      )}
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

  const MediaFrame = inline ? "span" : "div";
  const thumbnail = media !== undefined && (
    <MediaFrame
      aria-hidden="true"
      className={cn(
        "inline-grid shrink-0 place-items-center overflow-hidden",
        inline ? "size-6 rounded-md" : "size-8 rounded-xl",
      )}
    >
      {typeof media === "string" || media === null ? (
        <ResourceImage
          image={media}
          name=""
          inset="none"
          background="none"
          fallback="icon"
          className="size-full"
        />
      ) : (
        media
      )}
    </MediaFrame>
  );
  if (inline) {
    const layoutClass = "inline-flex min-h-8 max-w-full min-w-0 items-center gap-1.5 text-sm/6";
    const content = (
      <>
        {thumbnail}
        {label}
        {quantityLabel && (
          <span className="shrink-0 text-xs font-medium tabular-nums">{quantityLabel}</span>
        )}
      </>
    );

    return link ? (
      <Link
        {...link}
        className={cn(
          layoutClass,
          "group/relation-link outline-none focus-visible:ring-2 focus-visible:ring-ring",
        )}
      >
        {content}
      </Link>
    ) : (
      <span className={layoutClass}>{content}</span>
    );
  }

  return (
    <Item
      size="sm"
      variant="muted"
      render={link ? <Link {...link} /> : undefined}
      className="min-w-0 flex-nowrap"
    >
      {thumbnail && <ItemMedia>{thumbnail}</ItemMedia>}
      <ItemContent className="min-w-0">{label}</ItemContent>
      {(quantityLabel || destination) && (
        <ItemActions className="max-w-1/2 min-w-0 shrink-0">
          {quantityLabel && (
            <span className="truncate text-xs font-medium tabular-nums" title={quantityLabel}>
              {quantityLabel}
            </span>
          )}
          {destination && (
            <ArrowUpRightIcon
              aria-hidden="true"
              className="size-3.5 shrink-0 text-muted-foreground"
            />
          )}
        </ItemActions>
      )}
    </Item>
  );
}
