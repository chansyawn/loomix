import type { ReleaseCheck, ReleaseCheckIssue } from "../types.ts";

export const breedingCheck: ReleaseCheck = {
  id: "plants/breeding",
  run({ dataset: { catalog } }) {
    const issues: ReleaseCheckIssue[] = [];
    const flowers = new Set(
      catalog.items
        .filter((item) => item.kind === "plant" && item.flowerColorTagIds?.length)
        .map((item) => item.id),
    );
    for (const series of catalog.collections) {
      for (const { parentItemIds, productItemId } of series.flowerBreeding ?? []) {
        if (![...parentItemIds, productItemId].every((id) => flowers.has(id)))
          issues.push({
            path: `collections/${series.id}/${productItemId}`,
            message: "杂交图谱中的亲本或产物缺少花色，请复核配方对应的物品",
          });
      }
    }
    return { issues };
  },
};
