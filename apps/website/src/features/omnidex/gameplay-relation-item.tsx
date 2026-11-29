import { Link, type LinkComponentProps } from "@tanstack/react-router";
import { ArrowUpRightIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Item, ItemActions, ItemContent, ItemMedia } from "@/ui/components/item";
import { cn } from "@/ui/lib/utils";
import { RecipeItemImage } from "../dishes/recipe-item-image";
import { useOmnidexOrigin } from "./navigation";
import { RecordImage } from "./record-image";

export function GameplayRelationItem({
  name,
  image,
  imageFallback = "icon",
  thumbnail,
  cardBackground,
  quantity,
  note,
  labelClassName,
  destination,
  variant = "default",
}: {
  name: string;
  image: string | null;
  imageFallback?: "icon" | "none";
  thumbnail?: ReactNode;
  cardBackground?: string | null;
  quantity?: number;
  note?: string;
  labelClassName?: string;
  destination?: LinkComponentProps<"a">;
  variant?: "default" | "inline" | "overview" | "thumbnail";
}) {
  const origin = useOmnidexOrigin();
  const link = destination ? { ...destination, state: { omnidexOrigin: origin } } : undefined;
  const quantityLabel = quantity === undefined ? undefined : `×${quantity}`;
  const label = (
    <span
      className={cn(
        "min-w-0 flex-1",
        cardBackground ? "wrap-anywhere whitespace-normal" : "truncate",
        labelClassName,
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

  const defaultThumbnail = cardBackground ? (
    <RecipeItemImage
      background={cardBackground}
      image={image}
      className={variant === "default" ? "size-full" : "size-8"}
    />
  ) : (
    <RecordImage
      key={image}
      image={image}
      name=""
      inset="none"
      background="none"
      fallback={imageFallback}
      className={cn(
        "shrink-0",
        variant === "default"
          ? "size-full"
          : variant === "inline"
            ? "size-7 rounded-md"
            : "size-6 rounded-md",
      )}
    />
  );
  if (variant === "thumbnail") {
    const description = note ? `${name}（${note}）` : name;
    return link ? (
      <Link
        {...link}
        aria-label={description}
        title={description}
        className="inline-flex rounded-md focus-visible:ring-2 focus-visible:ring-ring"
      >
        {thumbnail}
      </Link>
    ) : (
      <span role="img" aria-label={description} title={description}>
        {thumbnail}
      </span>
    );
  }
  if (variant !== "default") {
    const layoutClass = cn(
      "inline-flex max-w-full min-w-0 items-center gap-1.5 whitespace-nowrap",
      variant === "overview" ? "min-h-8 text-sm/6" : "text-sm/5",
    );
    const content = (
      <>
        {thumbnail ?? defaultThumbnail}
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
      <ItemMedia aria-hidden="true" variant="image">
        {thumbnail ?? defaultThumbnail}
      </ItemMedia>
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
