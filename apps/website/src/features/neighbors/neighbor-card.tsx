import { SeasonMarked } from "@/features/seasons/marks";
import { PortraitCard } from "@/features/wiki-pages/list-page/portrait-card";
import { m } from "@/paraglide/messages.js";
import type { NeighborSummary } from "./view";

const galaxyTones: Partial<Record<number, string>> = { 1: "leaf", 2: "apricot", 3: "aqua" };

export function neighborTone({ stars }: NeighborSummary) {
  const galaxies = [...new Set(stars.flatMap(({ galaxyIndex }) => galaxyIndex ?? []))];
  return galaxies.length === 1 ? galaxyTones[galaxies[0]] : undefined;
}

export function NeighborCard({
  neighbor,
  birthday,
}: {
  neighbor: NeighborSummary;
  birthday?: string;
}) {
  return (
    <SeasonMarked layout="portrait" themeSeasons={neighbor.themeSeasons}>
      <PortraitCard
        destination={{ to: "/neighbors/$id", params: { id: String(neighbor.id) } }}
        name={neighbor.name}
        image={neighbor.portrait?.image ?? null}
        backdrop={
          <span className="artwork-swatch artwork-bloom" data-tone={neighborTone(neighbor)} />
        }
        subtitle={[neighbor.galaxies.join(m.list_separator()), birthday]}
      />
    </SeasonMarked>
  );
}
