import { useRef, type ComponentProps, type ReactNode } from "react";
import { EntryLink } from "@/features/entry-relations/links";
import { CardFaceImage } from "@/features/resources/card-face-image";
import { artworkGroup, cornerLink } from "@/features/wiki-pages/list-page/card-styles";
import { m } from "@/paraglide/messages.js";
import { Tooltip, TooltipContent, TooltipTrigger, useHintTooltip } from "@/ui/components/tooltip";
import { cn } from "@/ui/lib/utils";
import type { EntrySummary } from "../data/entry";
import { itemLocation, type ItemDestination } from "../entry-location";
import { ItemSticker } from "./item-sticker";
import { rarityNames } from "./rarity";

export function CornerStickerArtwork({
  item,
  className,
}: Pick<ComponentProps<typeof ItemSticker>, "item" | "className">) {
  return (
    <>
      <span
        aria-hidden="true"
        className="pointer-events-none artwork-swatch scale-110 bg-background"
      />
      <ItemSticker item={item} className={className} />
    </>
  );
}

const stickerPositions = {
  list: "inset-x-0 top-0 mx-auto h-26 max-w-29",
  member: "inset-x-0 top-0 mx-auto h-22 max-w-25",
  inline: "inset-s-0 top-1/2 h-11 w-12 -translate-y-5",
};

export function ItemWithCornerSticker({
  children,
  sticker,
  label,
  anchorId,
  current = false,
  layout = "member",
  showLinkTooltip = true,
}: {
  children: ReactNode;
  sticker?: (EntrySummary & ItemDestination) | null;
  label?: string;
  anchorId?: string;
  current?: boolean;
  layout?: keyof typeof stickerPositions;
  showLinkTooltip?: boolean;
}) {
  const anchor = useRef<HTMLDivElement>(null);
  const { rootProps, triggerProps } = useHintTooltip();
  if (!sticker) return children;
  const inline = layout === "inline";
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
      cornerLink,
      "isolate aria-[current=page]:cursor-help",
      inline ? "size-7" : "size-8",
    ),
  };
  const artwork = (
    <span className="artwork-corner relative grid size-full place-items-center">
      <CornerStickerArtwork
        item={{ id: sticker.id, image, rarity: sticker.rarity }}
        className={inline ? "size-6" : "size-7"}
      />
    </span>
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
    <div ref={anchor} className={cn(artworkGroup(inline), inline && "w-fit max-w-full")}>
      {children}
      {/* 两个入口各自聚焦。贴纸跟随主图图位，名称折行和网格列宽都不影响位置。 */}
      <div
        className={cn(
          "pointer-events-none absolute flex items-end justify-end rounded-full",
          stickerPositions[layout],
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
