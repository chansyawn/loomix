import { Link } from "@tanstack/react-router";
import { cn } from "cn";
import { Skeleton } from "@/ui/components/skeleton";
import { DisplayBase, DisplayBaseTint } from "@/features/wiki-pages/list-page/display-base";
import { compactGrid } from "@/features/wiki-pages/list-page/grid-layout";
import { CardCaption, cardCaptionClass } from "@/features/wiki-pages/list-page/card-caption";
import type { CatalogEntrySummary } from "./data/entry";
import { catalogEntryLocation } from "./entry-location";
import { useOmnidexOrigin } from "./navigation";
import { PrismaticBaseLayers } from "./prismatic-base-layers";
import { qualityNames } from "./quality";
import { ResourceImage } from "@/features/resources/resource-image";

const cardSize = { aspectRatio: 4 / 3, captionHeightRem: 3.25 };
const stageClass = "relative isolate";
const stageStyle = { aspectRatio: cardSize.aspectRatio };
const captionStyle = { height: `${cardSize.captionHeightRem}rem` };
const qualityTints = ["#b2b1aa", "#83b4ba", "#b59abd", "#d3a436"] as const;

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

  return (
    <Link
      {...catalogEntryLocation(item)}
      state={{ omnidexOrigin: origin }}
      className="group block min-w-0 rounded-2xl text-center outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span aria-hidden="true" className={`${stageClass} block`} style={stageStyle}>
        <DisplayBase>
          {quality === 4 ? (
            <PrismaticBaseLayers />
          ) : (
            <DisplayBaseTint
              fill={qualityTints[quality ?? -1] ?? "var(--border)"}
              cornerOpacity={quality === 3 ? 0.83 : undefined}
            />
          )}
        </DisplayBase>
        <ResourceImage
          image={image}
          name=""
          variant="thumbnail"
          className={cn(
            "absolute aspect-auto motion-safe:transition-transform motion-safe:group-hover:-translate-y-1",
            imageSize === "compact"
              ? "inset-x-[20%] bottom-[14%] h-[74%]"
              : "inset-x-[12%] top-[-4%] h-[90%]",
          )}
        />
      </span>
      <div
        className={
          variant === "member" ? "flex min-w-0 flex-col items-center px-2 pt-1" : cardCaptionClass
        }
        style={captionStyle}
      >
        {variant === "member" ? (
          <>
            <p
              className="line-clamp-2 max-w-full font-heading text-sm/5 font-semibold"
              title={name}
            >
              {name}
            </p>
            {subtitle?.trim() ? (
              <span
                className="max-w-full truncate text-xs/4 text-muted-foreground"
                title={subtitle}
              >
                {subtitle}
              </span>
            ) : null}
          </>
        ) : (
          <CardCaption name={name} summary={subtitle} />
        )}
        {quality === null ? null : <span className="sr-only">品阶 {qualityNames[quality]}</span>}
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
          <DisplayBase>
            <DisplayBaseTint fill="var(--muted)" />
          </DisplayBase>
        </div>
        <div className={`${cardCaptionClass} gap-1`} style={captionStyle}>
          <Skeleton className="h-5 w-3/5" />
          {showSubtitle ? <Skeleton className="h-3 w-1/3" /> : null}
        </div>
      </div>
    ),
  };
}
