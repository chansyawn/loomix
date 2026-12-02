import { Link, type LinkComponentProps } from "@tanstack/react-router";
import { ArrowUpRightIcon } from "lucide-react";
import type { ReactElement } from "react";
import { Item } from "@/ui/components/item";
import { cn } from "@/ui/lib/utils";
import { useOmnidexOrigin } from "./navigation";
import { ResourceImage } from "@/ui/resource-image";

type RelationItemMedia = string | null | ReactElement;

type RelationItemContentProps = {
  name: string;
  media?: RelationItemMedia;
  thumbnailSize?: "default" | "wide";
  quantity?: number;
  note?: string;
};

const labelClasses = {
  default: "line-clamp-2 text-sm/4 wrap-anywhere",
  inline: "truncate",
  navigation: "wrap-anywhere",
};

const thumbnailClasses = {
  default: "size-8 rounded-xl",
  inline: "size-6 rounded-md",
  navigation: "size-6 rounded-md",
  wide: "h-8 w-16 rounded-md",
};

export function GameplayRelationItem({
  destination,
  variant = "default",
  ...contentProps
}: RelationItemContentProps & {
  destination?: LinkComponentProps<"a">;
  variant?: "default" | "inline";
}) {
  const origin = useOmnidexOrigin();
  const link = destination ? { ...destination, state: { omnidexOrigin: origin } } : undefined;
  const content = <RelationItemContent {...contentProps} layout={variant} />;
  if (variant === "inline") {
    const layoutClass =
      "inline-flex min-h-8 max-w-full min-w-0 items-center gap-1.5 text-sm/6 whitespace-nowrap";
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
      <div className={layoutClass}>{content}</div>
    );
  }

  return (
    <Item
      size="sm"
      variant="muted"
      render={link ? <Link {...link} /> : undefined}
      className="min-w-0 flex-nowrap"
    >
      {content}
      {link && (
        <ArrowUpRightIcon
          aria-hidden="true"
          className={cn(
            "size-3.5 shrink-0 text-muted-foreground",
            contentProps.quantity !== undefined && "-ms-1.5",
          )}
        />
      )}
    </Item>
  );
}

export function RelationItemContent({
  name,
  media,
  thumbnailSize = "default",
  quantity,
  note,
  layout,
}: RelationItemContentProps & { layout: keyof typeof labelClasses }) {
  const quantityLabel = quantity === undefined ? undefined : `×${quantity}`;
  return (
    <>
      {media !== undefined && (
        <div
          aria-hidden="true"
          className={cn(
            "grid shrink-0 place-items-center overflow-hidden [&_svg]:pointer-events-none",
            thumbnailClasses[thumbnailSize === "default" ? layout : thumbnailSize],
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
        </div>
      )}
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
      {quantityLabel !== undefined && (
        <span
          className="max-w-1/2 shrink-0 truncate text-xs font-medium tabular-nums"
          title={quantityLabel}
        >
          {quantityLabel}
        </span>
      )}
    </>
  );
}
