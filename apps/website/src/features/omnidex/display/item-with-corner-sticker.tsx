import { useRef, type ComponentProps, type ReactNode } from "react";
import { EntryLink } from "@/features/entry-relations/links";
import { CardFaceImage } from "@/features/resources/card-face-image";
import { m } from "@/paraglide/messages.js";
import { Tooltip, TooltipContent, TooltipTrigger, useHintTooltip } from "@/ui/components/tooltip";
import { cn } from "@/ui/lib/utils";
import type { EntrySummary } from "../data/entry";
import { itemLocation, type ItemDestination } from "../entry-location";
import { ItemSticker } from "./item-sticker";
import { rarityNames } from "./rarity";

export function CornerStickerArtwork({
  item,
  interactive,
  className,
}: ComponentProps<typeof ItemSticker>) {
  return (
    <>
      <span
        aria-hidden="true"
        className={cn(
          "pointer-events-none artwork-swatch scale-110 bg-background",
          interactive && "artwork-bloom",
        )}
      />
      <ItemSticker item={item} interactive={interactive} className={className} />
    </>
  );
}

export function ItemWithCornerSticker({
  children,
  sticker,
  label,
  anchorId,
  current = false,
  inline = false,
  showLinkTooltip = true,
}: {
  children: ReactNode;
  sticker?: (EntrySummary & ItemDestination) | null;
  label?: string;
  anchorId?: string;
  current?: boolean;
  inline?: boolean;
  showLinkTooltip?: boolean;
}) {
  const anchor = useRef<HTMLDivElement>(null);
  const { rootProps, triggerProps } = useHintTooltip();
  if (!sticker) return children;
  const name = label ?? sticker.name;
  const image = sticker.card ? (
    <CardFaceImage face={sticker.card.face} className="h-full max-w-full rotate-10" />
  ) : (
    sticker.image
  );
  const controlProps = {
    id: anchorId,
    "data-anchor-highlight": anchorId ? "" : undefined,
    "aria-label": name,
    "aria-description":
      sticker.rarity === null
        ? undefined
        : m.rarity_label({ rarity: rarityNames[sticker.rarity]() }),
    className: cn(
      "group pointer-events-auto relative isolate grid shrink-0 place-items-center rounded-full focus-visible:control-focus aria-[current=page]:cursor-help",
      inline ? "size-7" : "size-8",
    ),
  };
  const artwork = (
    <CornerStickerArtwork
      item={{ id: sticker.id, image, rarity: sticker.rarity }}
      interactive={!current}
      className={inline ? "size-6" : "size-7"}
    />
  );
  const control = current ? (
    <button type="button" aria-current="page" {...controlProps}>
      {artwork}
    </button>
  ) : (
    <EntryLink {...itemLocation(sticker)} {...controlProps}>
      {artwork}
    </EntryLink>
  );
  return (
    <div ref={anchor} className={cn("relative min-w-0", inline && "w-fit max-w-full")}>
      {children}
      {/* 两个入口各自聚焦。贴纸跟随主图图位，名称折行和网格列宽都不影响位置。 */}
      <div
        className={cn(
          "pointer-events-none absolute flex items-end justify-end rounded-full",
          inline
            ? "inset-s-0 top-1/2 h-11 w-12 -translate-y-5"
            : "inset-x-0 top-0 mx-auto h-22 max-w-25",
        )}
      >
        {current || showLinkTooltip ? (
          <Tooltip {...rootProps}>
            <TooltipTrigger {...(current && triggerProps)} render={control} />
            <TooltipContent anchor={anchor} side="bottom" sideOffset={8}>
              {name}
            </TooltipContent>
          </Tooltip>
        ) : (
          control
        )}
      </div>
    </div>
  );
}
