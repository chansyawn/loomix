import type { ReactElement } from "react";
import { ResourceImage } from "@/features/resources/resource-image";
import { cardBloom, cardLift } from "@/features/wiki-pages/list-page/card-styles";
import { cn } from "@/ui/lib/utils";

export function ItemSticker({
  item: { image, rarity },
  variant = "sticker",
  compact = true,
  interactive,
  className,
}: {
  item: { image: string | null | ReactElement; rarity?: number | null };
  variant?: "thumbnail" | "sticker";
  compact?: boolean;
  interactive?: boolean;
  className?: string;
}) {
  const artwork = cn("size-full", rarity !== undefined && "p-0.5", interactive && cardLift);
  return (
    <span
      aria-hidden="true"
      className={cn("relative isolate grid size-11 shrink-0 place-items-center", className)}
    >
      {rarity !== undefined && (
        <span
          data-rarity={rarity}
          data-compact={compact || undefined}
          className={cn("item-display-base", interactive && cardBloom)}
        />
      )}
      {typeof image === "string" || image === null ? (
        <ResourceImage image={image} alt="" variant={variant} className={artwork} />
      ) : (
        <span className={cn("relative grid place-items-center", artwork)}>{image}</span>
      )}
    </span>
  );
}
