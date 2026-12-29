import type { Dataset } from "@loomix/schema/dataset";
import { neighborAvatar } from "@/features/neighbors/portrait";
import {
  projectNeighborRewards,
  type KeepsakeRow,
  type NeighborRewards,
} from "@/features/neighbors/reward-data";
import type { OmnidexIndex } from "@/features/omnidex/data/omnidex";
import { projectCollectionRewards, type CategoryTier } from "@/features/omnidex/rewards/data";
import { projectSeasons, type Season } from "@/features/seasons/data";
import type { SeasonIndex, SeasonMark } from "@/features/seasons/relations";
import { formatPurchasePrice } from "@/features/shops/quotes";
import { createRewardProjector, type RewardAmount, type RewardItem } from "./reward-data";

type NeighborLink = ReturnType<typeof neighborAvatar>;
type Exchange = { neighbor: NeighborLink; row: KeepsakeRow };
type WonderExchange = { season: SeasonMark; row: Season["wonderKeepsakes"][number] };
export type ExclusiveCondition =
  | { kind: "set" | "furniture" | "recipe" }
  | { kind: "clothing"; minBondLevel: number };
type ExclusiveSource = ExclusiveCondition & {
  neighbor: NeighborLink;
  item: RewardItem;
};

export type RewardRelations = {
  completion?: RewardAmount[];
  collections?: RewardAmount[];
  categories?: CategoryTier[];
  milestones?: { season: SeasonMark; tier: Season["milestones"][number] }[];
  currencyFor?: { season: SeasonMark; endReturn: RewardItem | null }[];
  returnsFrom?: { season: SeasonMark; currency: RewardItem }[];
  passes?: { season: SeasonMark; daily: boolean; quantity: number }[];
  keepsakes?: Exchange[];
  payments?: Exchange[];
  wonder?: WonderExchange[];
  wonderPayments?: WonderExchange[];
  exclusive?: ExclusiveSource[];
  offers?: { id: string; item: RewardItem; price: string; shop: string }[];
};

function indexNeighborRewards(
  neighbor: NeighborLink,
  { keepsakes, exclusive }: NeighborRewards,
  clothingLevel: number | undefined,
  relations: (item: RewardItem) => RewardRelations | undefined,
) {
  for (const row of keepsakes) {
    const source = { neighbor, row };
    const target = relations(row.reward.item);
    if (target) (target.keepsakes ??= []).push(source);
    const payment = relations(row.cost.item)!;
    (payment.payments ??= []).push(source);
    if (row.repeatCost && row.repeatCost.item.id !== row.cost.item.id) {
      const repeat = relations(row.repeatCost.item)!;
      (repeat.payments ??= []).push(source);
    }
  }
  if (!exclusive) return;
  function add(condition: ExclusiveCondition, item: RewardItem) {
    const target = relations(item)!;
    (target.exclusive ??= []).push({ neighbor, ...condition, item });
  }
  if (exclusive.furniture) {
    add({ kind: "set" }, exclusive.furniture.set);
    for (const member of exclusive.furniture.members) {
      add({ kind: "furniture" }, member.item);
      for (const card of member.cards) add({ kind: "furniture" }, card);
    }
  }
  if (exclusive.recipe) {
    add({ kind: "recipe" }, exclusive.recipe.dish);
    add({ kind: "recipe" }, exclusive.recipe.card);
  }
  for (const outfit of exclusive.clothing) {
    if (clothingLevel === undefined) throw new Error("挚友服缺少友邻事件条件");
    add({ kind: "clothing", minBondLevel: clothingLevel }, outfit);
  }
}

export function indexRewards(
  dataset: Dataset,
  index: OmnidexIndex,
  seasonIndex: SeasonIndex,
  houses: ReadonlyMap<number, number>,
) {
  const project = createRewardProjector(index, houses);
  const { item } = project;
  const byEntry = new Map<number, RewardRelations>();
  const byNeighbor = new Map<number, NeighborRewards>();
  // 卡片的反查跟随成品详情，但来源保留实际卡片，链接仍能定位卡片章节。
  function relations(target: RewardItem) {
    if (target.browsable === false || target.houseNeighborId !== undefined) return;
    const id = target.card?.targetId ?? target.id;
    const result: RewardRelations = byEntry.get(id) ?? {};
    byEntry.set(id, result);
    return result;
  }
  const clothingLevel = dataset.neighbors.rewardEvents.find(
    ({ kind }) => kind === "clothing",
  )?.minBondLevel;
  for (const neighbor of dataset.neighbors.neighbors) {
    const rewards = projectNeighborRewards(neighbor, project);
    byNeighbor.set(neighbor.id, rewards);
    indexNeighborRewards(neighborAvatar(neighbor, index.image), rewards, clothingLevel, relations);
  }
  const rewards = projectCollectionRewards(index.catalog, project);
  for (const collection of rewards.collections) {
    const source = item(collection.id);
    relations(source)!.completion = collection.rewards;
    for (const reward of collection.rewards) {
      const target = relations(reward.item);
      if (target) (target.collections ??= []).push({ item: source, quantity: reward.quantity });
    }
  }
  for (const tier of rewards.categories) {
    for (const reward of tier.rewards) {
      const target = relations(reward.item);
      if (target) (target.categories ??= []).push(tier);
    }
  }
  const seasons = projectSeasons(
    dataset,
    seasonIndex,
    project,
    byNeighbor,
    rewards.collections,
    index,
  );
  for (const {
    id,
    name,
    image,
    milestones,
    wonderKeepsakes,
    dailyPassRewards,
    wonderPassRewards,
    currency,
    endReturn,
  } of seasons.seasons) {
    const season = { id, name, image };
    (relations(currency)!.currencyFor ??= []).push({ season, endReturn });
    if (endReturn) (relations(endReturn)!.returnsFrom ??= []).push({ season, currency });
    for (const tier of milestones) {
      for (const reward of tier.rewards) {
        const target = relations(reward.item);
        if (target) (target.milestones ??= []).push({ season, tier });
      }
    }
    for (const row of wonderKeepsakes) {
      const target = relations(row.reward.item);
      if (target) (target.wonder ??= []).push({ season, row });
      const cost = relations(row.cost.item)!;
      (cost.wonderPayments ??= []).push({ season, row });
    }
    for (const [daily, entries] of [
      [true, dailyPassRewards],
      [false, wonderPassRewards],
    ] as const)
      for (const reward of entries) {
        const target = relations(reward.item);
        if (target) (target.passes ??= []).push({ season, daily, quantity: reward.quantity });
      }
  }
  const shop = index.catalog.shops.find((shop) => shop.id === "giftarium");
  if (shop)
    for (const offer of index.catalog.purchaseOffers) {
      if (offer.shopId !== shop.id) continue;
      const currency = item(offer.currencyItemId);
      const target = relations(currency)!;
      (target.offers ??= []).push({
        id: offer.id,
        item: item(offer.deliveredItemId),
        price: formatPurchasePrice(offer.price, currency.name),
        shop: shop.name,
      });
    }
  return { byEntry, byNeighbor, seasons, rewards };
}
