import type { Item } from "@loomix/schema/catalog";
import type { Dataset } from "@loomix/schema/dataset";

type SeasonPrize = Extract<Item, { kind: "furniture" | "clothing" | "lucaFruit" }>;
type Exchange = { neighborId: number; keepsakeId: number };

export function seasonRewards({
  catalog,
  neighbors,
  themeSeasons,
}: Pick<Dataset, "catalog" | "neighbors" | "themeSeasons">) {
  const items = new Map(catalog.items.map((item) => [item.id, item]));
  const neighborById = new Map(neighbors.neighbors.map((neighbor) => [neighbor.id, neighbor]));
  return themeSeasons.map((season) => {
    const prizes = new Map<number, SeasonPrize>();
    const exchanges = new Map<number, Exchange[]>();
    const keepsakeIds = new Map<number, Set<number>>();

    // 共同货币、展示型奖励和友邻日常赠礼不能据此认作当季物品。
    function includePrize(id: number) {
      const prize = items.get(id);
      if (prize?.kind === "furniture" || prize?.kind === "clothing" || prize?.kind === "lucaFruit")
        prizes.set(id, prize);
    }

    for (const neighborId of season.neighborIds) {
      const neighbor = neighborById.get(neighborId)!;
      const ids = new Set<number>();
      for (const entry of neighbor.keepsakes) {
        if (entry.cost.itemId !== season.currencyItemId) continue;
        ids.add(entry.id);
        const id = entry.reward.itemId;
        includePrize(id);
        const sources = exchanges.get(id) ?? [];
        sources.push({ neighborId, keepsakeId: entry.id });
        exchanges.set(id, sources);
      }
      keepsakeIds.set(neighborId, ids);
    }
    for (const entry of season.wonderKeepsakes) includePrize(entry.reward.itemId);
    for (const milestone of season.milestones)
      for (const reward of milestone.rewards) includePrize(reward.itemId);
    return { season, prizes, exchanges, keepsakeIds };
  });
}
