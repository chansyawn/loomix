import { EntryLink } from "@/features/entry-relations/links";
import { ResourceImage } from "@/features/resources/resource-image";
import { cardLift, cardLink } from "@/features/wiki-pages/list-page/card-styles";
import { wideGrid } from "@/features/wiki-pages/list-page/grid-layout";
import { m } from "@/paraglide/messages.js";
import { Skeleton } from "@/ui/components/skeleton";
import type { Pattern } from "./data";
import { constructionLocation } from "./location";

const frame = "relative block aspect-330/194";

export const decalGroupPresentation = {
  grid: wideGrid,
  card: <Skeleton className={frame} />,
};

export function DecalGroupCard({
  group,
  match,
}: {
  group: Pattern;
  match?: Pattern["decals"][number];
}) {
  const count = group.decals.length;
  return (
    <EntryLink
      {...constructionLocation(group, match?.id)}
      className={`@container block min-w-0 rounded-3xl ${cardLink}`}
    >
      <div className={`${frame} text-[#fff8d6] ${cardLift}`}>
        <svg
          aria-hidden="true"
          viewBox="0 0 330 194"
          className="absolute inset-0 size-full fill-[#5d554a]"
        >
          <path d="M36 0H294Q330 0 330 36V158Q330 194 294 194H36Q0 194 0 158V36Q0 0 36 0Z" />
        </svg>
        <ResourceImage
          image={group.image}
          alt=""
          variant="thumbnail"
          className="absolute inset-x-[5.45%] top-[7.7%] aspect-294/110"
        />
        <svg
          aria-hidden="true"
          viewBox="0 0 330 194"
          className="absolute inset-0 size-full font-heading font-bold"
        >
          <path className="fill-[#5d554a]" d="M15 15H58Q61 22 59 34Q56 55 35 57Q23 59 15 55Z" />
          <text x="31" y="43" fontSize="30" fill="currentColor" textAnchor="middle">
            {count}
          </text>
        </svg>
        <span className="sr-only">{m.variety_count({ count })}</span>
        <div className="absolute inset-x-[5%] top-[64%] bottom-[3%] grid place-items-center">
          <h2
            className="line-clamp-2 text-center font-heading text-[clamp(0.875rem,7.8cqw,1.5rem)] leading-tight font-bold text-balance wrap-anywhere"
            title={group.name}
          >
            {group.name}
          </h2>
        </div>
      </div>
      {match && (
        <span className="mt-1 block text-center text-sm text-muted-foreground">{match.name}</span>
      )}
    </EntryLink>
  );
}
