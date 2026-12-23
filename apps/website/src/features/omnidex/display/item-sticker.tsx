import { ResourceImage } from "@/features/resources/resource-image";
import { cn } from "@/ui/lib/utils";

export function ItemSticker({
  item,
  className,
}: {
  item: { image: string | null; rarity: number | null };
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn("relative isolate grid size-11 shrink-0 place-items-center", className)}
    >
      <span data-rarity={item.rarity} className="item-display-base" />
      <ResourceImage image={item.image} alt="" variant="sticker" className="size-full p-0.5" />
    </span>
  );
}
