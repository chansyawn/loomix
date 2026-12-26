import type { Season } from "@/features/seasons/data";
import type { SeasonsSearch } from "@/features/seasons/search";
import { m } from "@/paraglide/messages.js";

export type SeasonTarget = {
  kind: "seasonSection";
  id: string;
  name: string;
  label: string;
  image: string | null;
  search: Pick<SeasonsSearch, "season" | "view"> & { chapter?: number };
  hash?: string;
  keywords?: string[];
};

export function seasonTargets(
  season: Pick<
    Season,
    | "id"
    | "name"
    | "image"
    | "volumes"
    | "neighbors"
    | "wonderKeepsakes"
    | "passDescription"
    | "dailyPassRewards"
    | "wonderPassRewards"
    | "milestones"
    | "collections"
  >,
) {
  const { id, name, image, volumes } = season;
  const targets: SeasonTarget[] = [];
  function section(
    view: "keepsakes" | "rewards" | "story",
    title: string,
    hash?: string,
    keywords?: string[],
  ) {
    targets.push({
      kind: "seasonSection",
      id: `${id}/${hash ?? view}`,
      name: title,
      label: name,
      image,
      search: { season: id, view },
      hash,
      keywords,
    });
  }
  const hasFriends = season.neighbors.some(({ keepsakes }) => keepsakes.length);
  if (hasFriends || season.wonderKeepsakes.length)
    section("keepsakes", m.keepsakes(), undefined, hasFriends ? [m.neighbor_keepsakes()] : []);
  if (season.wonderKeepsakes.length) section("keepsakes", m.wonder_keepsakes(), "wonder");
  if (season.passDescription || season.dailyPassRewards.length || season.wonderPassRewards.length)
    section("keepsakes", m.travel_pass(), "passes", [m.wonder_pass(), m.season_exchange_guide()]);
  if (season.milestones.length || season.collections.length)
    section("rewards", m.collection_rewards());
  if (season.milestones.length) section("rewards", m.quantity_rewards(), "milestones");
  if (season.collections.length) section("rewards", m.completion_rewards(), "series");
  if (volumes.length) section("story", m.season_story());
  for (const volume of volumes) {
    for (const chapter of volume.chapters) {
      targets.push({
        kind: "seasonSection",
        id: `${id}/chapter/${chapter.id}`,
        name: chapter.name,
        label: `${name} · ${volume.name}`,
        image: chapter.cover,
        search: { season: id, view: "story", chapter: chapter.id },
        hash: "chapter",
        keywords: [m.season_story()],
      });
    }
  }
  return targets;
}
