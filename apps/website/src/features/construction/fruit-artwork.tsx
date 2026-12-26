import { CornerStickerArtwork } from "@/features/omnidex/display/item-with-corner-sticker";
import { ItemSticker } from "@/features/omnidex/display/item-sticker";
import { ResourcePhoto } from "@/features/resources/resource-image";
import { cn } from "@/ui/lib/utils";
import type { LucaFruit } from "./data";

export function FruitArtwork({ fruit, detail = false }: { fruit: LucaFruit; detail?: boolean }) {
  if (!fruit.preview)
    return (
      <span className="absolute inset-0 grid place-items-center">
        <ItemSticker item={fruit} className="aspect-square h-5/6 w-auto" interactive={!detail} />
      </span>
    );
  return (
    <span className={cn("absolute inset-0 drop-shadow-photo", !detail && "artwork-lift")}>
      <ResourcePhoto image={fruit.preview} alt={detail ? fruit.name : ""} eager={detail} />
      {fruit.image && (
        <span className="pointer-events-none absolute inset-e-[3%] bottom-[5%] isolate grid aspect-square h-2/5 max-h-14 place-items-center">
          <CornerStickerArtwork item={fruit} className="size-[88%]" />
        </span>
      )}
    </span>
  );
}
