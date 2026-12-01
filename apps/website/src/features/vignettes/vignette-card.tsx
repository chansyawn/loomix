import { SparkleIcon } from "lucide-react";
import { wideGrid } from "@/features/list-page/grid-layout";
import { RecordImage } from "@/features/omnidex/record-image";
import { Skeleton } from "@/ui/components/skeleton";
import { VignetteLink, type VignetteOrigin } from "./navigation";
import type { VignetteSummary } from "./view";

const cardClass =
  "block min-w-0 overflow-hidden rounded-3xl bg-[#5dad91] text-center text-[#15372e] [--vignette-frame:#fffbd9] [--vignette-trim:#bbe752] dark:bg-[#31594c] dark:text-[#eef6dc] dark:[--vignette-frame:#8a9271] dark:[--vignette-trim:#7c9c52]";
const frameClass =
  "relative bg-[linear-gradient(to_bottom,var(--vignette-frame)_0_84%,var(--vignette-trim)_84%_88%,transparent_88%)] px-1.5 pt-1.5";
const coverClass = "relative aspect-2/1 overflow-hidden rounded-2xl bg-muted";
const captionClass = "flex h-10 min-w-0 items-center justify-center px-3";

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
          <RecordImage
            key={entry.image}
            image={entry.image}
            name=""
            fit="cover"
            inset="none"
            fallback="icon"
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
        <h2
          className="max-w-full truncate font-heading text-base/6 font-semibold"
          title={entry.name}
        >
          {entry.name}
        </h2>
      </div>
    </VignetteLink>
  );
}

export const vignetteCardPresentation = {
  grid: wideGrid(40),
  card: (
    <div aria-hidden="true" className={cardClass}>
      <div className={frameClass}>
        <div className={coverClass}>
          <Skeleton className="size-full" />
        </div>
      </div>
      <div className={captionClass}>
        <Skeleton className="h-5 w-3/5" />
      </div>
    </div>
  ),
};
