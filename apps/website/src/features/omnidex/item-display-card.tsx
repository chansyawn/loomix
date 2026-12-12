import { m } from "@/paraglide/messages.js";
import { Link } from "@tanstack/react-router";
import { cn } from "cn";
import { Skeleton } from "@/ui/components/skeleton";
import { compactGrid } from "@/features/wiki-pages/list-page/grid-layout";
import type { CatalogEntrySummary } from "./data/entry";
import { catalogEntryLocation } from "./entry-location";
import { useOmnidexOrigin } from "./navigation";
import { qualityNames } from "./quality";
import { ResourceImage } from "@/features/resources/resource-image";

const cardSize = { aspectRatio: 4 / 3, captionHeightRem: 3.25 };
const stageClass = "relative isolate";
const stageStyle = { aspectRatio: cardSize.aspectRatio };
const captionClass = "flex min-w-0 flex-col items-center px-2 pt-1";
const captionStyle = { height: `${cardSize.captionHeightRem}rem` };
const qualityTints = ["#cacac6", "#83b4ba", "#a085a7", "#d3a63b"];

function ItemDisplayBase({ quality }: { quality: number | null }) {
  return (
    <span className="item-display-base">
      {quality === 4 ? (
        <span className="item-display-base-prismatic" />
      ) : quality !== null && qualityTints[quality] ? (
        <span className="item-display-base-tint" style={{ background: qualityTints[quality] }} />
      ) : null}
    </span>
  );
}

export function ItemDisplayCard({
  item,
  subtitle,
  variant = "list",
  imageSize = "default",
}: {
  item: Pick<CatalogEntrySummary, "id" | "name" | "image" | "quality">;
  subtitle?: string | null;
  variant?: "list" | "member";
  imageSize?: "default" | "compact";
}) {
  const origin = useOmnidexOrigin();
  const { image, name, quality } = item;
  const Title = variant === "member" ? "p" : "h2";

  return (
    <Link
      {...catalogEntryLocation(item)}
      state={{ omnidexOrigin: origin }}
      className="group block min-w-0 rounded-2xl text-center outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span aria-hidden="true" className={`${stageClass} block`} style={stageStyle}>
        <ItemDisplayBase quality={quality} />
        <ResourceImage
          image={image}
          alt=""
          variant="thumbnail"
          className={cn(
            "absolute inset-x-[12%] top-[-9%] aspect-auto h-[95%] motion-safe:transition-transform motion-safe:group-hover:-translate-y-1",
            imageSize === "compact" && "scale-78",
          )}
        />
      </span>
      <div className={captionClass} style={captionStyle}>
        <Title
          className={cn(
            "max-w-full font-heading font-semibold",
            variant === "member" ? "line-clamp-2 text-sm/5" : "truncate text-base/6",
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
        {quality === null ? null : (
          <span className="sr-only">
            {m.quality()} {qualityNames[quality]()}
          </span>
        )}
      </div>
    </Link>
  );
}

export function itemDisplayPresentation({ showSubtitle = true }: { showSubtitle?: boolean } = {}) {
  return {
    grid: compactGrid,
    virtualCardSize: cardSize,
    card: (
      <div aria-hidden="true">
        <div className={stageClass} style={stageStyle}>
          <ItemDisplayBase quality={null} />
        </div>
        <div className={`${captionClass} gap-1`} style={captionStyle}>
          <Skeleton className="h-5 w-3/5" />
          {showSubtitle ? <Skeleton className="h-3 w-1/3" /> : null}
        </div>
      </div>
    ),
  };
}
