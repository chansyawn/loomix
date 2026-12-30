import type { Dataset } from "@loomix/schema/dataset";
import type { SeasonIndex } from "./relations";
import type { RewardItem, RewardProjector } from "@/features/entry-relations/reward-data";
import type { NeighborRewards } from "@/features/neighbors/reward-data";
import { neighborAvatar } from "@/features/neighbors/portrait";
import type { RewardCollection } from "@/features/omnidex/rewards/data";
import type { OmnidexIndex } from "@/features/omnidex/data/omnidex";
import { projectTagFacet } from "@/features/omnidex/data/tag-facets";

function previewItems(items: RewardItem[], seasonId: number, index: OmnidexIndex) {
  const illustrated = items.filter((item) => item.image);
  if (illustrated.length <= 3) return illustrated;
  // 生物和果实优先覆盖不同大类和装扮位置，其他物品优先展示各友邻靠后的纪念礼。
  const representatives = new Map<string | number, RewardItem>();
  for (const item of illustrated) {
    const record = index.byId.get(item.id)!.record;
    if (!("kind" in record)) continue;
    if (record.kind !== "creature" && record.kind !== "lucaFruit") {
      const source = item.themeSeasons?.find((mark) => mark.id === seasonId)?.exchange;
      if (source) representatives.set(source.neighborId, item);
      continue;
    }
    const category =
      record.kind === "creature"
        ? projectTagFacet(index.tagIndex, record.tagIds, "动物")[0]?.value
        : record.position;
    if (category === undefined) continue;
    const previous = representatives.get(category);
    if (!previous || (item.rarity ?? 0) > (previous.rarity ?? 0))
      representatives.set(category, item);
  }
  return [...new Set([...representatives.values(), ...illustrated])].slice(0, 3);
}

export function projectSeasons(
  dataset: Dataset,
  index: SeasonIndex,
  { item, amount }: RewardProjector,
  neighborRewards: ReadonlyMap<number, NeighborRewards>,
  collections: RewardCollection[],
  omnidex: OmnidexIndex,
) {
  const { image } = omnidex;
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
  const seasons = index.seasons.map(({ season, groups, keepsakeIds }) => {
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
      limitedTitleIds: season.limitedTitleIds,
      entryQuest: season.entryQuest,
      storyQuest: season.storyQuest,
      postSeasonInvitation: season.postSeasonInvitation,
      neighbors: season.neighborIds.map((id) => {
        const neighbor = neighbors.get(id)!;
        const rewards = neighborRewards.get(id)!;
        return {
          ...neighborAvatar(neighbor, image),
          portrait: image(neighbor.images.favour),
          hasCompanionGifts: !!rewards.exclusive?.furniture,
          keepsakes: rewards.keepsakes.filter((row) => keepsakeIds.get(id)!.has(row.id)),
        };
      }),
      region: {
        id: region.id,
        name: region.name,
        image: image(region.stationImage),
        explorationCount: region.explorationIsletIds.length,
        encounterCount: encounters.size,
      },
      groups: groups.map(({ kind, ids }) => ({
        kind,
        count: ids.length,
        preview: previewItems(ids.map(item), season.id, omnidex),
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
