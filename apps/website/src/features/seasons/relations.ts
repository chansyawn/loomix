import type { Dataset } from "@loomix/schema/dataset";
import type { createImageResolver } from "@loomix/schema/assets";
import type { ThemeSeason } from "@loomix/schema/seasons";
import { isToolSkin } from "../clothing/tool-skin.ts";

export type SeasonMark = {
  id: number;
  name: string;
  image: string | null;
  exchange?: { neighborId: number; keepsakeId: number };
};
export type SeasonTagged = { themeSeasons?: SeasonMark[] };
export type SeasonMarks = ReadonlyMap<number, SeasonMark[]>;
const groupKinds = ["creature", "furniture", "lucaFruit", "utilityItem", "clothing"] as const;
export type SeasonGroup = (typeof groupKinds)[number];

export function seasonKeepsakes(
  neighbor: Dataset["neighbors"]["neighbors"][number],
  season: ThemeSeason,
) {
  return neighbor.keepsakes.filter((entry) => entry.cost.itemId === season.currencyItemId);
}

export function indexSeasons(dataset: Dataset, image: ReturnType<typeof createImageResolver>) {
  const entries = new Map<number, SeasonMark[]>();
  const neighbors = new Map<number, SeasonMark[]>();
  const regions = new Map<number, SeasonMark[]>();
  const items = new Map(dataset.catalog.items.map((item) => [item.id, item]));
  const neighborById = new Map(
    dataset.neighbors.neighbors.map((neighbor) => [neighbor.id, neighbor]),
  );
  function add(index: Map<number, SeasonMark[]>, id: number, mark: SeasonMark) {
    const marks = index.get(id) ?? [];
    marks.push(mark);
    index.set(id, marks);
  }
  const seasons = dataset.themeSeasons.map((season) => {
    const mark: SeasonMark = { id: season.id, name: season.name, image: image(season.image) };
    const groups = new Map<SeasonGroup, Set<number>>(
      groupKinds.map((kind) => [kind, new Set<number>()]),
    );
    const toolSkins = new Set<number>();
    const exchanges = new Map<number, NonNullable<SeasonMark["exchange"]>[]>();
    for (const id of season.creatureIds) groups.get("creature")!.add(id);
    groups.get("utilityItem")!.add(season.currencyItemId).add(season.bellItemId);
    for (const id of season.collectionIds) add(entries, id, mark);
    add(regions, season.regionId, mark);

    // 共同货币、展示型奖励和友邻日常物品不随友邻获得季标。
    function includePrize(id: number) {
      const prize = items.get(id);
      if (!prize) return;
      const { kind } = prize;
      if (kind === "furniture" || kind === "clothing" || kind === "lucaFruit")
        groups.get(kind)!.add(id);
      if (kind === "clothing" && isToolSkin(prize)) toolSkins.add(id);
    }
    for (const neighborId of season.neighborIds) {
      add(neighbors, neighborId, mark);
      const neighbor = neighborById.get(neighborId)!;
      for (const entry of seasonKeepsakes(neighbor, season)) {
        const id = entry.reward.itemId;
        includePrize(id);
        const sources = exchanges.get(id) ?? [];
        sources.push({ neighborId, keepsakeId: entry.id });
        exchanges.set(id, sources);
      }
    }
    for (const entry of season.wonderKeepsakes) includePrize(entry.reward.itemId);
    for (const milestone of season.milestones)
      for (const reward of milestone.rewards) includePrize(reward.itemId);
    for (const [kind, ids] of groups) {
      for (const id of ids) {
        const sources = exchanges.get(id);
        const direct = kind !== "utilityItem" && sources?.length === 1;
        add(entries, id, direct ? { ...mark, exchange: sources[0] } : mark);
      }
    }
    return {
      season,
      mark,
      toolSkinCount: toolSkins.size,
      groups: Array.from(groups, ([kind, ids]) => ({ kind, ids: [...ids] })).filter(
        (group) => group.ids.length,
      ),
    };
  });
  return { entries, neighbors, regions, seasons };
}
export type SeasonIndex = ReturnType<typeof indexSeasons>;
