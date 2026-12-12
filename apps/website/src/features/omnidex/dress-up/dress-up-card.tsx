import { m } from "@/paraglide/messages.js";
import { Link } from "@tanstack/react-router";
import DressUpOutfitBack from "@/assets/omnidex/dress-up-outfit-back.svg?react";
import DressUpOutfitBase from "@/assets/omnidex/dress-up-outfit-base.svg?react";
import { catalogEntryLocation } from "@/features/omnidex/entry-location";
import { qualityNames } from "@/features/omnidex/quality";
import { ResourceImage } from "@/features/resources/resource-image";
import { useOmnidexOrigin } from "@/features/omnidex/navigation";
import { Skeleton } from "@/ui/components/skeleton";
import { compactGrid } from "@/features/wiki-pages/list-page/grid-layout";
import type { DressUpOutfit } from "./model";

const stageClass = "relative isolate aspect-312/464";
const captionClass =
  "absolute inset-x-[6%] top-[74%] bottom-[5%] flex min-w-0 flex-col items-center justify-center text-[#5a4632]";
const outfitTints = ["#cacac6", "#83b4ba", "#9f84a6", "#d3a63b", "#a2a6de"];

function OutfitCardArtwork({ quality, image }: { quality: number | null; image?: string | null }) {
  const tint = quality === null ? undefined : outfitTints[quality];
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 bottom-0 aspect-312/424"
      style={{ color: tint ?? "transparent" }}
    >
      <DressUpOutfitBack className="absolute inset-0 size-full" />
      <div className="outfit-display-panel">
        {quality === 4 ? (
          <span className="outfit-display-prismatic" />
        ) : (
          <span className="outfit-display-tint" />
        )}
      </div>
      {image !== undefined && (
        <div className="absolute inset-x-0 top-[-9.434%] bottom-0 overflow-hidden [clip-path:inset(0_0_26%)]">
          <ResourceImage
            image={image}
            alt=""
            variant="cover"
            className="absolute bottom-[1.293%] left-1/2 w-[153.846%] -translate-x-1/2 motion-safe:transition-transform motion-safe:group-hover:-translate-y-1"
          />
        </div>
      )}
      <DressUpOutfitBase className="absolute inset-0 size-full" />
    </div>
  );
}

export function DressUpOutfitCard({ outfit }: { outfit: DressUpOutfit }) {
  const origin = useOmnidexOrigin();
  const { name, image, quality, componentIds } = outfit;

  return (
    <Link
      {...catalogEntryLocation(outfit)}
      state={{ omnidexOrigin: origin }}
      className={`${stageClass} group block min-w-0 rounded-3xl text-center outline-none focus-visible:ring-2 focus-visible:ring-ring`}
    >
      <OutfitCardArtwork quality={quality} image={image} />
      <div className={captionClass}>
        <h2
          className="order-last max-w-full truncate font-heading text-base/6 font-bold"
          title={name}
        >
          {name}
        </h2>
        {componentIds === null ? null : (
          <span className="flex items-baseline gap-1 text-xs font-medium">
            <strong className="text-xl/6 font-bold tabular-nums">{componentIds.length}</strong>
            {m.label_unit_clothing()}
          </span>
        )}
      </div>
      {quality === null ? null : (
        <span className="sr-only">
          {m.quality()} {qualityNames[quality]()}
        </span>
      )}
    </Link>
  );
}

export const outfitDisplayPresentation = {
  grid: compactGrid,
  virtualCardSize: undefined,
  card: (
    <div aria-hidden="true" className={stageClass}>
      <OutfitCardArtwork quality={null} />
      <div className={`${captionClass} gap-1`}>
        <Skeleton className="h-3 w-1/3" />
        <Skeleton className="h-5 w-3/5" />
      </div>
    </div>
  ),
};
