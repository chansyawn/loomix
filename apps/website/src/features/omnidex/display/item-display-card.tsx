import { cardLink, cardLift } from "@/features/wiki-pages/list-page/card-styles";
import { m } from "@/paraglide/messages.js";
import { EntryLink, linkPressProps } from "@/features/entry-relations/links";
import { cn } from "@/ui/lib/utils";
import { Skeleton } from "@/ui/components/skeleton";
import { OverflowText, OverflowTooltip } from "@/ui/components/overflow-text";
import { itemGrid } from "@/features/wiki-pages/list-page/grid-layout";
import type { OmnidexEntrySummary } from "../data/entry";
import { CardFaceImage } from "@/features/resources/card-face-image";
import { itemLocation, type ItemDestination } from "../entry-location";
import { rarityNames } from "./rarity";
import { cardSubtitle } from "./display-values";
import { ResourceImage } from "@/features/resources/resource-image";

const cardHeightRem = (showSubtitle: boolean) => (showSubtitle ? 10.75 : 9.5);
const stageClass = "relative isolate grid h-26 grid-cols-1 grid-rows-1 place-items-center";
const artworkClass = cn(
  cardLift,
  "h-[90%] max-w-full motion-safe:duration-165 motion-safe:ease-out motion-safe:group-focus-visible:-translate-y-1 motion-safe:group-pressed:-translate-y-px",
);

export function ItemDisplayCard({
  item,
  destination = itemLocation(item),
  subtitle,
  subtitlePrefix,
  variant = "list",
  imageSize = "default",
}: {
  item: ItemDestination & Pick<OmnidexEntrySummary, "name" | "image" | "rarity">;
  destination?: React.ComponentProps<typeof EntryLink>;
  subtitle?: string | null;
  subtitlePrefix?: string | null;
  variant?: "list" | "member";
  imageSize?: "default" | "compact";
}) {
  const { image, name, rarity } = item;
  const rarityName = rarity === null ? null : rarityNames[rarity]();
  const detail = subtitle?.trim();
  const prefix = subtitlePrefix !== detail ? subtitlePrefix : null;
  const fullSubtitle = prefix ? cardSubtitle(prefix, detail) : detail;
  const Title = variant === "member" ? "p" : "h2";

  return (
    <OverflowTooltip>
      <EntryLink
        {...destination}
        {...linkPressProps}
        className={`grid min-w-0 grid-cols-1 content-start rounded-2xl text-center ${cardLink}`}
        style={{ height: `${cardHeightRem(Boolean(detail))}rem` }}
      >
        <span aria-hidden="true" className={stageClass}>
          <span
            data-rarity={rarity}
            className="item-display-base motion-safe:group-hover:item-display-bloom motion-safe:group-focus-visible:item-display-bloom"
          />
          {item.card ? (
            <CardFaceImage
              face={item.card.face}
              className={cn(artworkClass, variant === "list" && "has-[img]:journal-sticker-lg")}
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
            "mt-1 min-w-0 self-center px-1 font-heading font-semibold text-balance group-pressed:text-link motion-reduce:group-hover:text-link motion-reduce:group-focus-visible:text-link",
            variant === "member" ? "text-sm/5" : "text-base/5.5",
          )}
        >
          <OverflowText>{name}</OverflowText>
        </Title>
        {detail && (
          <span
            className="mt-0.5 flex h-4.5 min-w-0 flex-row-reverse flex-wrap content-start justify-center overflow-hidden px-1 text-xs/4.5 text-muted-foreground tabular-nums"
            data-overflow-text={fullSubtitle}
            aria-hidden={!prefix && detail === rarityName}
          >
            {prefix && <span className="shrink-0 whitespace-nowrap">{prefix} ·&nbsp;</span>}
            <span className="order-first max-w-full truncate" data-overflow-text={fullSubtitle}>
              {detail}
            </span>
          </span>
        )}
        {rarityName && (
          <span className="sr-only">
            {m.rarity()} {rarityName}
          </span>
        )}
      </EntryLink>
    </OverflowTooltip>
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
          <span className="item-display-base" />
        </div>
        <div className="flex flex-col items-center gap-1 pt-1">
          <Skeleton className="h-5 w-3/5" />
          {showSubtitle ? <Skeleton className="h-3 w-1/3" /> : null}
        </div>
      </div>
    ),
  };
}
