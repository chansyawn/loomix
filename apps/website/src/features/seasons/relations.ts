import type { Dataset } from "@loomix/schema/dataset";
import type { createImageResolver } from "@loomix/schema/assets";
import { seasonRewards } from "@loomix/game/seasons";
import { seasonGroupKinds, type SeasonMark } from "@loomix/schema/website-resources";
import { isToolSkin } from "../clothing/tool-skin.ts";

export type { SeasonMark };
export type SeasonTagged = { themeSeasons?: SeasonMark[] };
export type SeasonMarks = ReadonlyMap<number, SeasonMark[]>;
type SeasonGroup = (typeof seasonGroupKinds)[number];

export function indexSeasons(dataset: Dataset, image: ReturnType<typeof createImageResolver>) {
  const entries = new Map<number, SeasonMark[]>();
  const neighbors = new Map<number, SeasonMark[]>();
  const regions = new Map<number, SeasonMark[]>();
  function add(index: Map<number, SeasonMark[]>, id: number, mark: SeasonMark) {
    const marks = index.get(id) ?? [];
    marks.push(mark);
    index.set(id, marks);
  }
  const seasons = seasonRewards(dataset).map(({ season, prizes, exchanges, keepsakeIds }) => {
    const mark: SeasonMark = { id: season.id, name: season.name, image: image(season.markImage) };
    const groups = new Map<SeasonGroup, Set<number>>(
      seasonGroupKinds.map((kind) => [kind, new Set<number>()]),
    );
    for (const id of season.creatureIds) groups.get("creature")!.add(id);
    // 阿奇宝归属当季。星铃的兑换用途由纪念礼记录保留。
    groups.get("utilityItem")!.add(season.currencyItemId);
    for (const id of season.collectionIds) add(entries, id, mark);
    add(regions, season.regionId, mark);

    for (const neighborId of season.neighborIds) add(neighbors, neighborId, mark);
    for (const prize of prizes.values())
      groups.get(isToolSkin(prize) ? "toolSkin" : prize.kind)!.add(prize.id);
    for (const [kind, ids] of groups) {
      for (const id of ids) {
        const sources = exchanges.get(id);
        const direct = kind !== "utilityItem" && sources?.length === 1;
        add(entries, id, direct ? { ...mark, exchange: sources[0] } : mark);
      }
    }
    return {
      season,
      keepsakeIds,
      groups: Array.from(groups, ([kind, ids]) => ({ kind, ids: [...ids] })).filter(
        (group) => group.ids.length,
      ),
    };
  });
  return { entries, neighbors, regions, seasons };
}
export type SeasonIndex = ReturnType<typeof indexSeasons>;
