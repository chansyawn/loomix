import { cardLink, illustratedTitle } from "@/features/wiki-pages/list-page/card-styles";
import { m } from "@/paraglide/messages.js";
import { ResourceImage } from "@/features/resources/resource-image";
import { wideGrid } from "@/features/wiki-pages/list-page/grid-layout";
import { Skeleton } from "@/ui/components/skeleton";
import { EntryLink } from "@/features/entry-relations/links";
import type { VignetteSummary } from "./view";

const cardClass =
  "vignette-card-base relative block aspect-412/272 min-w-0 rounded-[9%] text-center text-[#fffbd9]";
const coverClass =
  "vignette-cover-mask absolute inset-x-[2.67%] top-[4.06%] h-[74.82%] overflow-hidden bg-muted";
const captionClass =
  "absolute inset-x-[7.28%] bottom-[3.68%] flex h-[14.71%] items-center justify-center";

function VignetteStars({ stars }: { stars: number }) {
  const extension = (stars - 1) * 27;
  return (
    <svg
      role="img"
      aria-label={m.readable_stars({ stars })}
      viewBox="0 0 390 204"
      className="pointer-events-none absolute inset-0 size-full"
    >
      <path
        fill="currentColor"
        d={`M0 0H${62 + extension}c-12 0-17 2-18 8l-1 9c-1 9-9 15-21 15H15C6 32 1 37 0 46Z`}
      />
      {Array.from({ length: stars }, (_, index) => (
        <path
          key={index}
          transform={`translate(${23 + index * 27} 15)`}
          className="fill-current text-[#f4cb68]"
          d="M-1-9Q2-11 4-6 5-4 8-3 12 0 8 3 5 4 4 6 2 11-1 9-3 8-5 4-11 2-9-2-8-4-5-5-3-9-1-9Z"
        />
      ))}
    </svg>
  );
}

export function VignetteCard({ entry }: { entry: VignetteSummary }) {
  return (
    <EntryLink
      to="/vignettes/$id"
      params={{ id: String(entry.id) }}
      className={`${cardClass} @container ${cardLink}`}
    >
      <div className={coverClass}>
        <ResourceImage
          image={entry.image}
          alt=""
          variant="cover"
          className="aspect-auto size-full"
        />
        <VignetteStars stars={entry.stars} />
      </div>
      <div className={captionClass}>
        <h2
          className={`line-clamp-2 font-heading text-[min(5cqw,1.25rem)] leading-tight font-semibold wrap-anywhere ${illustratedTitle}`}
          title={entry.name}
        >
          {entry.name}
        </h2>
      </div>
    </EntryLink>
  );
}

export const vignetteCardPresentation = {
  grid: wideGrid,
  card: (
    <div aria-hidden="true" className={cardClass}>
      <div className={coverClass}>
        <Skeleton className="size-full" />
      </div>
      <div className={captionClass}>
        <Skeleton className="h-1/2 w-2/5" />
      </div>
    </div>
  ),
};
