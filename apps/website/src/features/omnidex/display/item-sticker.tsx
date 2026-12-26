import type { ReactElement } from "react";
import { ResourceImage } from "@/features/resources/resource-image";
import { cn } from "@/ui/lib/utils";

export function ItemSticker({
  item: { id, image, rarity },
  variant = "sticker",
  compact = true,
  interactive,
  className,
}: {
  item: { id?: number; image: string | null | ReactElement; rarity?: number | null };
  variant?: "thumbnail" | "sticker";
  compact?: boolean;
  interactive?: boolean;
  className?: string;
}) {
  const utility = id !== undefined && __UTILITY_ITEM_IDS__.includes(id);
  const artwork = cn(
    utility ? "size-3/4" : "size-full",
    !utility && rarity !== undefined && "p-0.5",
    interactive && "artwork-lift",
  );
  return (
    <span
      data-slot="item-sticker"
      aria-hidden="true"
      className={cn("relative isolate grid size-11 shrink-0 place-items-center", className)}
    >
      {rarity !== undefined && (
        <span
          data-rarity={rarity}
          data-compact={compact || undefined}
          className={cn("item-display-base", interactive && "artwork-bloom")}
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
