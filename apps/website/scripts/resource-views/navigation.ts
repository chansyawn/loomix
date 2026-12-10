import type { SearchRecord } from "@loomix/schema/website-resources";
import { hasCompleteCardFace } from "@/features/omnidex/cards/data";
import type { CatalogEntryDetail } from "@/features/omnidex/entry-detail/catalog-entry-detail";
import type { StarseaDetail, neighborEncounterIslets } from "@/features/starsea/view";

type CardSearchRecord = Extract<SearchRecord, { kind: "card" }>;

export function verifyCatalogNavigation(
  id: number,
  model: CatalogEntryDetail,
  ids: ReadonlySet<number>,
  searchCards: readonly CardSearchRecord[],
) {
  for (const { entries } of model.navigation) {
    for (const entry of entries) {
      if (!ids.has(entry.id)) throw new Error(`目录详情 ${id} 的关联目标不存在：${entry.id}`);
    }
  }
  for (const card of searchCards) {
    if (card.overviewOnly) continue;
    const { category, detail } = model;
    const cards =
      card.cardKind === "inspoCard" && category === "furniture" && detail.kind === "item"
        ? detail.record.inspoCards
        : card.cardKind === "cookingRecipeItem" && category === "dishes" && detail.kind === "item"
          ? detail.record.recipeItems
          : card.cardKind === "appearanceUnlockCard" &&
              category === "dressUp" &&
              detail.kind === "appearance"
            ? detail.record.unlockCards.filter(({ face }) => hasCompleteCardFace(face))
            : [];
    if (!cards.some((entry) => entry.id === card.id))
      throw new Error(`卡片 ${card.id} 的搜索目标详情 ${id} 缺少卡片章节`);
  }
}

export function verifyEncounterNavigation(
  neighborId: number,
  { islets }: ReturnType<typeof neighborEncounterIslets>,
  isletDetails: ReadonlyMap<number, StarseaDetail>,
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
