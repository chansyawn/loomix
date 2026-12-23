import { ResourceImage } from "@/features/resources/resource-image";
import { cardBloom, cardLift } from "@/features/wiki-pages/list-page/card-styles";
import { cn } from "@/ui/lib/utils";

export function ItemSticker({
  item,
  interactive,
  className,
}: {
  item: { image: string | null; rarity: number | null };
  interactive?: boolean;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn("relative isolate grid size-11 shrink-0 place-items-center", className)}
    >
      <span
        data-rarity={item.rarity}
        className={cn("item-display-base", interactive && cardBloom)}
      />
      <ResourceImage
        image={item.image}
        alt=""
        variant="sticker"
        className={cn("size-full p-0.5", interactive && cardLift)}
      />
    </span>
  );
}
