import MarkerStar from "@/assets/rarity-markers/star.svg?react";
import { CardPhoto, WideCard } from "@/features/wiki-pages/list-page/wide-card";
import { m } from "@/paraglide/messages.js";
import type { VignetteSummary } from "./view";

function VignetteStars({ stars }: { stars: number }) {
  return (
    <span
      role="img"
      aria-label={m.readable_stars({ stars })}
      className="flex min-h-4.5 items-center justify-center gap-px text-[#df9d23] dark:text-[#ffd472]"
    >
      {Array.from({ length: stars }, (_, index) => (
        <MarkerStar key={index} aria-hidden="true" className="size-3.5 [&_path]:fill-current" />
      ))}
    </span>
  );
}

export function VignetteCard({ entry }: { entry: VignetteSummary }) {
  return (
    <WideCard
      destination={{ to: "/vignettes/$id", params: { id: String(entry.id) } }}
      name={entry.name}
      subtitle={[<VignetteStars key="stars" stars={entry.stars} />, entry.size]}
    >
      <CardPhoto image={entry.image} />
    </WideCard>
  );
}
