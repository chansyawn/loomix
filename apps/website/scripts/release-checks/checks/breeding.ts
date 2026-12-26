import { limitedSourceProducts } from "../../../src/features/plants/flower-breeding-series.ts";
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
    const products = new Set<number>();
    for (const series of catalog.collections) {
      for (const { parentItemIds, productItemId } of series.flowerBreeding ?? []) {
        products.add(productItemId);
        if (![...parentItemIds, productItemId].every((id) => flowers.has(id)))
          issues.push({
            path: `collections/${series.id}/${productItemId}`,
            message: "杂交图谱中的亲本或产物缺少花色，请复核配方对应的物品",
          });
      }
    }
    for (const id of limitedSourceProducts)
      if (!products.has(id))
        issues.push({
          path: `items/${id}`,
          message: "记录较少的杂交配方已移除，请复核社区来源说明",
        });
    return { issues };
  },
};
