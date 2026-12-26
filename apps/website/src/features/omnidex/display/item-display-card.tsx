import { SeasonMarked } from "@/features/seasons/marks";
import { cardLink } from "@/features/wiki-pages/list-page/card-styles";
import { m } from "@/paraglide/messages.js";
import { EntryLink } from "@/features/entry-relations/links";
import { cn } from "@/ui/lib/utils";
import { Skeleton } from "@/ui/components/skeleton";
import { OverflowText, OverflowTooltip } from "@/ui/components/overflow-text";
import { itemGrid } from "@/features/wiki-pages/list-page/grid-layout";
import type { OmnidexEntrySummary } from "../data/entry";
import { CardFaceImage } from "@/features/resources/card-face-image";
import { itemLocation, type ItemDestination } from "../entry-location";
import { rarityNames } from "./rarity";
import type { CardSubtitle } from "./display-values";
import { ResourceImage } from "@/features/resources/resource-image";

const cardHeightRem = (showSubtitle: boolean) => (showSubtitle ? 10.75 : 9.5);
const stageClass = "relative isolate grid h-26 grid-cols-1 grid-rows-1 place-items-center";
const artworkClass = "h-[90%] max-w-full artwork-lift";

export function ItemDisplayCard({
  item,
  destination = itemLocation(item),
  subtitle,
  variant = "list",
  imageSize = "default",
}: {
  item: ItemDestination & Pick<OmnidexEntrySummary, "name" | "image" | "rarity" | "themeSeasons">;
  destination?: React.ComponentProps<typeof EntryLink>;
  subtitle?: CardSubtitle | null;
  variant?: "list" | "member";
  imageSize?: "default" | "compact";
}) {
  const { image, name, rarity } = item;
  const rarityName = rarity === null ? null : rarityNames[rarity]();
  const { primary, prefix, suffix } =
    typeof subtitle === "object" && subtitle ? subtitle : { primary: subtitle?.trim() };
  const fullSubtitle = [prefix, primary, suffix].filter(Boolean).join(" · ");
  const Title = variant === "member" ? "p" : "h2";

  return (
    <SeasonMarked layout={variant} itemId={item.id} themeSeasons={item.themeSeasons}>
      <OverflowTooltip>
        <EntryLink
          {...destination}
          className={`grid min-w-0 grid-cols-1 content-start rounded-2xl text-center ${cardLink}`}
          style={
            variant === "list" ? { height: `${cardHeightRem(Boolean(primary))}rem` } : undefined
          }
        >
          <span aria-hidden="true" className={cn(stageClass, variant === "member" && "h-22")}>
            <span data-rarity={rarity} className="item-display-base artwork-bloom" />
            {item.card ? (
              <CardFaceImage
                face={item.card.face}
                className={cn(
                  artworkClass,
                  variant === "list" && "scale-85 rotate-15 has-[img]:journal-sticker",
                )}
              />
            ) : (
              <ResourceImage
                image={image}
                alt=""
                variant={variant === "list" ? "card" : "sticker"}
                className={cn(artworkClass, imageSize === "compact" && "scale-78")}
              />
            )}
          </span>
          <Title
            className={cn(
              "mt-1 min-w-0 self-center px-1 text-balance link-label",
              variant === "member" ? "type-name" : "grid h-11 items-center type-title",
            )}
          >
            <OverflowText>{name}</OverflowText>
          </Title>
          {primary && (
            <span
              className={cn(
                "mt-0.5 flex h-4.5 min-w-0 flex-wrap content-start justify-center overflow-hidden px-1 type-caption text-muted-foreground tabular-nums",
                prefix && "flex-row-reverse",
              )}
              data-overflow-text={fullSubtitle}
              aria-hidden={fullSubtitle === rarityName}
            >
              {prefix && <span className="shrink-0 whitespace-nowrap">{prefix} ·&nbsp;</span>}
              <span className="order-first max-w-full truncate" data-overflow-text={fullSubtitle}>
                {primary}
              </span>
              {suffix && <span className="shrink-0 whitespace-nowrap">&nbsp;· {suffix}</span>}
            </span>
          )}
          {rarityName && (
            <span className="sr-only">
              {m.rarity()} {rarityName}
            </span>
          )}
        </EntryLink>
      </OverflowTooltip>
    </SeasonMarked>
  );
}

export function itemDisplayPresentation({ showSubtitle = true }: { showSubtitle?: boolean } = {}) {
  const heightRem = cardHeightRem(showSubtitle);
  return {
    grid: itemGrid,
    virtualCardSize: { heightRem },
    card: (
      <div aria-hidden="true" style={{ height: `${heightRem}rem` }}>
        <div className={stageClass}>
          <span className="artwork-swatch" />
        </div>
        <div className="flex flex-col items-center gap-0.5 pt-1">
          <div className="grid h-11 w-full place-items-center">
            <Skeleton className="h-5 w-3/5" />
          </div>
          {showSubtitle ? <Skeleton className="h-3 w-1/3" /> : null}
        </div>
      </div>
    ),
  };
}
