import type { SearchRecord } from "@loomix/schema/website-resources";
import type { OmnidexEntryDetail } from "@/features/omnidex/entry-detail/omnidex-entry-detail";
import type { IsletDetail, neighborEncounterIslets } from "@/features/starsea/view";

type CardSearchRecord = Extract<SearchRecord, { kind: "card" }>;

export function verifyOmnidexNavigation(
  id: number,
  model: OmnidexEntryDetail,
  ids: ReadonlySet<number>,
  searchCards: readonly CardSearchRecord[],
) {
  const { groups, counterparts, sourceSeeds } = model.relations;
  for (const entries of [counterparts, sourceSeeds, ...groups.map((group) => group.items)]) {
    const seen = new Set([id]);
    for (const entry of entries) {
      if (!ids.has(entry.id)) throw new Error(`目录详情 ${id} 的关联目标不存在：${entry.id}`);
      if (seen.has(entry.id)) throw new Error(`目录详情 ${id} 的关联目标重复：${entry.id}`);
      seen.add(entry.id);
    }
  }
  for (const card of searchCards) {
    const { category, detail } = model;
    const cards =
      card.cardKind === "inspoCard" && category === "furniture" && detail.kind === "item"
        ? detail.record.inspoCards
        : card.cardKind === "cookingRecipeItem" && category === "dishes" && detail.kind === "item"
          ? detail.record.recipeItems
          : card.cardKind === "appearanceUnlockCard" &&
              category === "clothing" &&
              detail.kind === "appearance"
            ? detail.record.unlockCards
            : [];
    if (!cards.some((entry) => entry.id === card.id))
      throw new Error(`卡片 ${card.id} 的搜索目标详情 ${id} 缺少卡片章节`);
  }
}

export function verifyEncounterNavigation(
  neighborId: number,
  { islets }: ReturnType<typeof neighborEncounterIslets>,
  isletDetails: ReadonlyMap<number, IsletDetail>,
) {
  for (const { id, anchor } of islets) {
    const target = isletDetails.get(id);
    if (
      !target?.regions.some(
        ({ encounterAnchor, neighbors }) =>
          encounterAnchor === anchor && neighbors.some((neighbor) => neighbor.id === neighborId),
      )
    )
      throw new Error(`友邻 ${neighborId} 的星屿详情 ${id} 缺少邂逅章节 ${anchor}`);
  }
}
