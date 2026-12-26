import type { Dataset } from "@loomix/schema/dataset";
import type { SeasonIndex } from "./relations";
import type { RewardProjector } from "@/features/entry-relations/reward-data";
import type { NeighborRewards } from "@/features/neighbors/reward-data";
import { neighborAvatar } from "@/features/neighbors/portrait";
import type { RewardCollection } from "@/features/omnidex/rewards/data";
import type { OmnidexIndex } from "@/features/omnidex/data/omnidex";

export function projectSeasons(
  dataset: Dataset,
  index: SeasonIndex,
  { item, amount }: RewardProjector,
  neighborRewards: ReadonlyMap<number, NeighborRewards>,
  collections: RewardCollection[],
  image: OmnidexIndex["image"],
) {
  const neighbors = new Map(dataset.neighbors.neighbors.map((neighbor) => [neighbor.id, neighbor]));
  const regions = new Map(dataset.starsea.regions.map((region) => [region.id, region]));
  const collectionsById = new Map(collections.map((collection) => [collection.id, collection]));
  const seasonalCurrencies = new Set(dataset.themeSeasons.map((season) => season.currencyItemId));
  const ordinaryCurrencies = new Set<number>();
  for (const { keepsakes } of neighborRewards.values()) {
    for (const { cost } of keepsakes) {
      if (!seasonalCurrencies.has(cost.item.id)) ordinaryCurrencies.add(cost.item.id);
    }
  }
  const seasons = index.seasons.map(({ season, groups, toolSkinCount }) => {
    const region = regions.get(season.regionId)!;
    const encounters = new Set(
      region.encounters.flatMap((encounter) => encounter.candidateIsletIds ?? []),
    );
    return {
      id: season.id,
      name: season.name,
      image: image(season.image),
      subtitle: season.subtitle,
      calendar: season.calendar,
      neighbors: season.neighborIds.map((id) => ({
        ...neighborAvatar(neighbors.get(id)!, image),
        hasCompanionGifts: !!neighborRewards.get(id)?.exclusive?.furniture,
        keepsakes: neighborRewards
          .get(id)!
          .keepsakes.filter((row) => row.cost.item.id === season.currencyItemId),
      })),
      region: {
        id: region.id,
        name: region.name,
        image: image(region.stationImage),
        explorationCount: region.explorationIsletIds.length,
        encounterCount: encounters.size,
      },
      toolSkinCount,
      groups: groups.map(({ kind, ids }) => ({
        kind,
        count: ids.length,
        preview: ids.slice(0, 3).map(item),
      })),
      collections: season.collectionIds.map((id) => {
        const collection = collectionsById.get(id);
        if (!collection) throw new Error(`奇季系列缺少集齐奖励：${id}`);
        return {
          ...collection,
          memberCount: collection.members.length,
          members: collection.members.slice(0, 3),
        };
      }),
      currency: item(season.currencyItemId),
      endReturn: season.endReturnItemId ? item(season.endReturnItemId) : null,
      passDescription: season.passDescription,
      wonderPassRewards: season.wonderPassRewards.map(amount),
      dailyPassRewards: season.dailyPassRewards.map(amount),
      wonderKeepsakes: season.wonderKeepsakes.map(({ id, cost, reward }) => ({
        id,
        cost: amount(cost),
        reward: amount(reward),
      })),
      milestones: season.milestones.map(({ id, threshold, rewards }) => ({
        id,
        threshold,
        rewards: rewards.map(amount),
      })),
      volumes: season.volumes.map((volume) => ({
        ...volume,
        chapters: volume.chapters.map((chapter) => ({ ...chapter, cover: image(chapter.cover) })),
      })),
    };
  });
  return { seasons, ordinaryCurrencies: Array.from(ordinaryCurrencies, item) };
}
export type SeasonsData = ReturnType<typeof projectSeasons>;
export type Season = SeasonsData["seasons"][number];
