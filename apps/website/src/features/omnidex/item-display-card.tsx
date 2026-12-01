import { Link } from "@tanstack/react-router";
import { cn } from "cn";
import { Skeleton } from "@/ui/components/skeleton";
import { compactGrid, type GridLayout } from "../list-page/grid-layout";
import type { CatalogEntrySummary } from "../omnidex-view";
import { catalogEntryLocation } from "./entry-location";
import { ItemDisplayBase } from "./item-display-base";
import { useOmnidexOrigin } from "./navigation";
import { qualityNames } from "./quality";
import { RecordImage } from "./record-image";

const stageClass = "relative isolate aspect-4/3";
const captionClass = "flex h-13 min-w-0 flex-col items-center px-2 pt-1";

const itemDisplayGrid: GridLayout = {
  ...compactGrid(52),
  estimateHeight: (width) => width * 0.75 + 52,
};

export function ItemDisplayCard({
  item,
  subtitle,
  variant = "list",
}: {
  item: Pick<CatalogEntrySummary, "id" | "name" | "image" | "quality">;
  subtitle?: string | null;
  variant?: "list" | "member";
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
      <span aria-hidden="true" className={`${stageClass} block`}>
        <ItemDisplayBase quality={quality} />
        <RecordImage
          key={image}
          image={image}
          name=""
          inset="none"
          background="none"
          fallback="icon"
          className="absolute inset-x-[12%] top-[-4%] aspect-auto h-[90%] motion-safe:transition-transform motion-safe:group-hover:-translate-y-1"
        />
      </span>
      <div className={captionClass}>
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
        {quality === null ? null : <span className="sr-only">品阶 {qualityNames[quality]}</span>}
      </div>
    </Link>
  );
}

export function itemDisplayPresentation({ showSubtitle = true }: { showSubtitle?: boolean } = {}) {
  return {
    grid: itemDisplayGrid,
    card: (
      <div aria-hidden="true">
        <div className={stageClass}>
          <ItemDisplayBase />
        </div>
        <div className={`${captionClass} gap-1`}>
          <Skeleton className="h-5 w-3/5" />
          {showSubtitle ? <Skeleton className="h-3 w-1/3" /> : null}
        </div>
      </div>
    ),
  };
}
