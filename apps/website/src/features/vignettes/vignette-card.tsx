import { SparkleIcon } from "lucide-react";
import { wideGrid } from "@/features/wiki-pages/list-page/grid-layout";
import { CardCaption, cardCaptionClass } from "@/features/wiki-pages/list-page/card-caption";
import { ResourceImage } from "@/features/resources/resource-image";
import { Skeleton } from "@/ui/components/skeleton";
import { VignetteLink, type VignetteOrigin } from "./navigation";
import type { VignetteSummary } from "./view";

const cardClass =
  "block min-w-0 overflow-hidden rounded-3xl bg-[#5dad91] text-center text-[#15372e] [--vignette-frame:#fffbd9] [--vignette-trim:#bbe752] dark:bg-[#31594c] dark:text-[#eef6dc] dark:[--vignette-frame:#8a9271] dark:[--vignette-trim:#7c9c52]";
const frameClass =
  "relative bg-[linear-gradient(to_bottom,var(--vignette-frame)_0_84%,var(--vignette-trim)_84%_88%,transparent_88%)] px-1.5 pt-1.5";
const coverClass = "relative aspect-2/1 overflow-hidden rounded-2xl bg-muted";
const captionClass = `h-11 ${cardCaptionClass}`;

export function VignetteCard({
  entry,
  origin,
}: {
  entry: VignetteSummary;
  origin: VignetteOrigin;
}) {
  return (
    <VignetteLink
      entry={entry}
      origin={origin}
      className={`${cardClass} outline-none focus-visible:ring-2 focus-visible:ring-ring`}
    >
      <div className={frameClass}>
        <div className={coverClass}>
          <ResourceImage
            image={entry.image}
            name=""
            variant="cover"
            className="aspect-auto size-full"
          />
        </div>
        <span
          role="img"
          aria-label={`${entry.stars} 星`}
          className="absolute top-0 left-0 flex gap-0.5 rounded-br-xl bg-(--vignette-frame) pt-2 pr-2.5 pb-1.5 pl-3 text-[#bc8023] dark:text-[#4f3108]"
        >
          {Array.from({ length: entry.stars }, (_, index) => (
            <SparkleIcon
              key={index}
              aria-hidden="true"
              strokeWidth={3}
              className="size-3.5 fill-current"
            />
          ))}
        </span>
      </div>
      <div className={captionClass}>
        <CardCaption name={entry.name} summary={`${entry.terrain} · ${entry.size}`} />
      </div>
    </VignetteLink>
  );
}

export const vignetteCardPresentation = {
  grid: wideGrid,
  card: (
    <div aria-hidden="true" className={cardClass}>
      <div className={frameClass}>
        <div className={coverClass}>
          <Skeleton className="size-full" />
        </div>
      </div>
      <div className={`${captionClass} gap-1`}>
        <Skeleton className="h-5 w-3/5" />
        <Skeleton className="h-3 w-1/3" />
      </div>
    </div>
  ),
};
