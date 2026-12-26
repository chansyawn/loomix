import { createImageResolver } from "@loomix/schema/assets";
import { isToolSkin } from "../../../src/features/clothing/tool-skin.ts";
import { indexSeasons } from "../../../src/features/seasons/relations.ts";
import type { ReleaseCheck, ReleaseCheckIssue } from "../types.ts";

export const seasonCheck: ReleaseCheck = {
  id: "seasons/entries",
  run({ dataset, imageIndex }) {
    const { catalog, neighbors } = dataset;
    const { entries, seasons } = indexSeasons(dataset, createImageResolver(imageIndex));
    const items = new Map(catalog.items.map((item) => [item.id, item]));
    const people = new Map(neighbors.neighbors.map((neighbor) => [neighbor.id, neighbor]));
    const issues: ReleaseCheckIssue[] = [];
    const summary: string[] = [];
    for (const { season, groups } of seasons) {
      const path = `themeSeasons/${season.id}`;
      const ids = new Set<number>();
      for (const { kind, ids: members } of groups) {
        for (const id of members) {
          const marks = entries.get(id)?.filter((mark) => mark.id === season.id);
          const item = items.get(id);
          const expectedKind =
            item?.kind === "clothing" && isToolSkin(item) ? "toolSkin" : item?.kind;
          if (marks?.length !== 1 || ids.has(id) || expectedKind !== kind)
            issues.push({ path, message: `物品 ${id} 的季标与奇季分组不符` });
          ids.add(id);
          const exchange = marks?.[0]?.exchange;
          if (!exchange) continue;
          const target = people
            .get(exchange.neighborId)
            ?.keepsakes.find((row) => row.id === exchange.keepsakeId);
          if (target?.cost.itemId !== season.currencyItemId || target.reward.itemId !== id)
            issues.push({ path, message: `物品 ${id} 的季标跳转缺少对应纪念礼` });
        }
      }
      const prizes = [
        ...season.neighborIds.flatMap((id) =>
          (people.get(id)?.keepsakes ?? [])
            .filter((row) => row.cost.itemId === season.currencyItemId)
            .map((row) => row.reward),
        ),
        ...season.wonderKeepsakes.map((row) => row.reward),
        ...season.milestones.flatMap((row) => row.rewards),
      ];
      for (const id of new Set(prizes.map((prize) => prize.itemId))) {
        const item = items.get(id);
        if (item && item.kind !== "utilityItem" && !ids.has(id))
          issues.push({
            path,
            message: `奖励 ${id} 出现未收录的物品类别 ${item.kind}，请复核季标`,
          });
      }
      const series = catalog.collections.filter((entry) => season.collectionIds.includes(entry.id));
      const members = new Set(series.flatMap((entry) => entry.memberIds ?? []));
      if (
        members.size !== season.creatureIds.length ||
        season.creatureIds.some((id) => !members.has(id))
      )
        issues.push({ path, message: "奇季生物与系列成员范围发生变化，请复核收集门槛" });
      if (dataset.source.dataRevision === 1885934 && season.id === 1) {
        const expected = {
          creature: 48,
          furniture: 11,
          clothing: 9,
          lucaFruit: 4,
          utilityItem: 1,
          toolSkin: 1,
        };
        if (
          groups.length !== Object.keys(expected).length ||
          groups.some((group) => group.ids.length !== expected[group.kind])
        )
          issues.push({ path, message: "沐雪季物品分类或数量变化，请复核当季奖励的归属" });
        const dailySets = new Set(
          season.neighborIds.map((id) => people.get(id)?.exclusiveRewards?.furnitureCollectionId),
        );
        const unrelated = [
          season.bellItemId,
          200025,
          200005,
          200003,
          ...catalog.collections
            .filter((entry) => dailySets.has(entry.id))
            .flatMap((entry) => entry.memberIds ?? []),
        ];
        if (unrelated.some((id) => ids.has(id)))
          issues.push({ path, message: "通用道具或友邻日常赠礼误加季标" });
      }
      summary.push(`${season.name} ${ids.size} 件物品，${series.length} 个系列`);
    }
    return { issues, summary: summary.join("、") };
  },
};
