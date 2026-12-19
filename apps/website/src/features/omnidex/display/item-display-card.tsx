import { cardLink, cardTitle, cardLift } from "@/features/wiki-pages/list-page/card-styles";
import { m } from "@/paraglide/messages.js";
import { EntryLink } from "@/features/entry-relations/links";
import { cn } from "@/ui/lib/utils";
import { Skeleton } from "@/ui/components/skeleton";
import { compactGrid } from "@/features/wiki-pages/list-page/grid-layout";
import type { OmnidexEntrySummary } from "../data/entry";
import { CardFaceImage } from "@/features/resources/card-face-image";
import { itemLocation, type ItemDestination } from "../entry-location";
import { rarityNames, rarityTint } from "./rarity";
import { ResourceImage } from "@/features/resources/resource-image";

const cardSize = { aspectRatio: 4 / 3, captionHeightRem: 4.5 };
const stageClass = "relative isolate";
const stageStyle = { aspectRatio: cardSize.aspectRatio };
const captionClass = "flex min-w-0 flex-col items-center px-2 pt-1";
const captionStyle = { height: `${cardSize.captionHeightRem}rem` };

function ItemDisplayBase({ rarity }: { rarity: number | null }) {
  const tint = rarityTint(rarity);
  return (
    <span className="item-display-base">
      {rarity === 4 ? (
        <span className="item-display-base-prismatic" />
      ) : tint ? (
        <span className="item-display-base-tint" style={{ background: tint }} />
      ) : null}
    </span>
  );
}

export function ItemDisplayCard({
  item,
  destination = itemLocation(item),
  subtitle,
  variant = "list",
  imageSize = "default",
}: {
  item: ItemDestination & Pick<OmnidexEntrySummary, "name" | "image" | "rarity">;
  destination?: React.ComponentProps<typeof EntryLink>;
  subtitle?: string | null;
  variant?: "list" | "member";
  imageSize?: "default" | "compact";
}) {
  const { image, name, rarity } = item;
  const Title = variant === "member" ? "p" : "h2";

  return (
    <EntryLink {...destination} className={`block min-w-0 rounded-2xl text-center ${cardLink}`}>
      <span aria-hidden="true" className={`${stageClass} block`} style={stageStyle}>
        <ItemDisplayBase rarity={rarity} />
        {item.card ? (
          <CardFaceImage
            face={item.card.face}
            className={cn(
              "absolute top-[-9%] left-1/2 h-[95%] max-w-[76%] -translate-x-1/2",
              cardLift,
              variant === "list" && "has-[img]:journal-sticker-lg",
            )}
          />
        ) : (
          <ResourceImage
            image={image}
            alt=""
            variant={variant === "list" ? "card" : "sticker"}
            className={cn(
              "absolute inset-x-[12%] top-[-9%] aspect-auto h-[95%]",
              cardLift,
              imageSize === "compact" && "scale-78",
            )}
          />
        )}
      </span>
      <div
        className={cn(captionClass, variant === "member" && "h-11 px-1")}
        style={variant === "list" ? captionStyle : undefined}
      >
        <Title
          className={cn(
            cardTitle,
            "max-w-full font-heading font-semibold",
            variant === "member"
              ? "line-clamp-2 text-sm/5 wrap-anywhere"
              : "line-clamp-2 text-base/6 wrap-anywhere",
          )}
          title={name}
        >
          {name}
        </Title>
        {subtitle?.trim() ? (
          <span className="max-w-full truncate text-xs/4 text-muted-foreground" title={subtitle}>
            {subtitle}
          </span>
        ) : null}
        {rarity === null ? null : (
          <span className="sr-only">
            {m.rarity()} {rarityNames[rarity]()}
          </span>
        )}
      </div>
    </EntryLink>
  );
}

export function itemDisplayPresentation({ showSubtitle = true }: { showSubtitle?: boolean } = {}) {
  return {
    grid: compactGrid,
    virtualCardSize: cardSize,
    card: (
      <div aria-hidden="true">
        <div className={stageClass} style={stageStyle}>
          <ItemDisplayBase rarity={null} />
        </div>
        <div className={`${captionClass} gap-1`} style={captionStyle}>
          <Skeleton className="h-5 w-3/5" />
          {showSubtitle ? <Skeleton className="h-3 w-1/3" /> : null}
        </div>
      </div>
    ),
  };
}
