import { Link } from "@tanstack/react-router";
import ClothingOutfitBack from "@/assets/omnidex/clothing-outfit-back.svg?react";
import ClothingOutfitBase from "@/assets/omnidex/clothing-outfit-base.svg?react";
import { catalogEntryLocation } from "@/features/omnidex/entry-location";
import { qualityBackgrounds, qualityNames } from "@/features/omnidex/quality";
import { RecordImage } from "@/features/omnidex/record-image";
import { useOmnidexOrigin } from "@/features/omnidex/navigation";
import { Skeleton } from "@/ui/components/skeleton";
import { compactGrid, type GridLayout } from "../list-page/grid-layout";
import type { ClothingOutfit } from "../omnidex-view";

const stageClass = "relative isolate aspect-2/3";
const backClass = "pointer-events-none absolute inset-x-0 top-[7%] h-[76%] w-full";
const baseClass = "pointer-events-none absolute inset-x-0 bottom-0 h-[35%] w-full text-border";
const captionClass =
  "absolute inset-x-[9%] top-[69%] bottom-[6%] flex min-w-0 flex-col items-center justify-center";
const outfitEdgeColors = [...qualityBackgrounds.slice(0, 4), "var(--chart-4)"];
const outfitGrid: GridLayout = {
  ...compactGrid(0),
  estimateHeight: (width) => width * 1.5,
};

export function ClothingOutfitCard({ outfit }: { outfit: ClothingOutfit }) {
  const origin = useOmnidexOrigin();
  const { name, image, quality, componentIds } = outfit;

  return (
    <Link
      {...catalogEntryLocation(outfit)}
      state={{ omnidexOrigin: origin }}
      className={`${stageClass} group block min-w-0 rounded-3xl text-center outline-none focus-visible:ring-2 focus-visible:ring-ring`}
    >
      <ClothingOutfitBack aria-hidden="true" className={backClass} />
      <RecordImage
        key={image}
        image={image}
        name=""
        fit="cover"
        background="none"
        inset="none"
        fallback="icon"
        className="absolute inset-x-0 top-[-2%] aspect-auto h-[103%] [clip-path:inset(0_1%_24%)] motion-safe:transition-transform motion-safe:group-hover:-translate-y-1"
      />
      <ClothingOutfitBase
        aria-hidden="true"
        className={baseClass}
        style={quality === null ? undefined : { color: outfitEdgeColors[quality] }}
      />
      <div className={captionClass}>
        <h2
          className="order-last max-w-full truncate font-heading text-base/6 font-bold"
          title={name}
        >
          {name}
        </h2>
        {componentIds === null ? null : (
          <span className="flex items-baseline gap-1 text-xs font-medium text-muted-foreground">
            <strong className="text-xl/6 font-bold text-foreground tabular-nums">
              {componentIds.length}
            </strong>
            件服装
          </span>
        )}
      </div>
      {quality === null ? null : <span className="sr-only">品阶 {qualityNames[quality]}</span>}
    </Link>
  );
}

export const outfitDisplayPresentation = {
  grid: outfitGrid,
  card: (
    <div aria-hidden="true" className={stageClass}>
      <ClothingOutfitBack className={backClass} />
      <ClothingOutfitBase className={baseClass} />
      <div className={`${captionClass} gap-1`}>
        <Skeleton className="h-3 w-1/3" />
        <Skeleton className="h-5 w-3/5" />
      </div>
    </div>
  ),
};
