import { hasCatalogItemDetail } from "@loomix/schema/website-resources";
import { createWebsiteTagIndex } from "../../../../src/features/omnidex/data/website-tags.ts";
import { INGREDIENT_TAG_GROUPS } from "../../../../src/features/dishes/ingredients/tag-filter-policy.ts";
import { createIngredientTagSource } from "../../../../src/features/dishes/ingredients/tag-source.ts";
import type { ReleaseCheck, ReleaseCheckIssue, ReleaseCheckResult } from "../../types.ts";
import type { TagFilterInput } from "./types.ts";

const reviewedCategories = ["食材_荤菜", "食材_素菜", "食材_原料", "食材_不宜使用"];

export function checkIngredientTagFilter({ tags, records }: TagFilterInput): ReleaseCheckResult {
  const issues: ReleaseCheckIssue[] = [];
  const tagIndex = createWebsiteTagIndex(tags);
  const ingredientRoot = tagIndex.findByName("食材");
  if (!ingredientRoot) {
    return { issues: [{ path: "gameplay-tags", message: "食材根不存在" }] };
  }

  const directChildren = (id: number) => tags.filter((tag) => tag.parentId === id);
  const reviewed = new Set<string>();
  for (const { rootName, label } of INGREDIENT_TAG_GROUPS) {
    for (const name of rootName ? [rootName] : reviewedCategories) {
      reviewed.add(name);
      const tag = tagIndex.findByName(name);
      if (!tag) issues.push({ path: label, message: `食材分组根不存在：${name}` });
      else if (tag.parentId !== ingredientRoot.id)
        issues.push({ path: label, message: `食材分组根不是食材的直接子级：${name}` });
      else if (rootName && directChildren(tag.id).length === 0)
        issues.push({ path: label, message: `食材分组没有子级：${label}` });
    }
  }

  for (const tag of directChildren(ingredientRoot.id)) {
    if (reviewed.has(tag.internalName)) continue;
    issues.push({
      path: "gameplay-tags:食材",
      message: `请复核食材一级标签 ${tag.internalName}（${tag.displayName ?? "无显示名"}）。属于分类时更新 reviewedCategories，属于独立维度时调整分组和查询参数。`,
    });
  }

  const source = createIngredientTagSource(tagIndex, records);
  for (const group of INGREDIENT_TAG_GROUPS) {
    if (source.groupRootIds[group.key].length === 0)
      issues.push({ path: group.label, message: `食材分组没有可见选项：${group.label}` });
  }

  const recordIds = new Set(records.map((record) => record.id));
  const ingredientCount = source.itemIds.filter((id) => recordIds.has(id)).length;
  return {
    issues,
    summary: `${INGREDIENT_TAG_GROUPS.length} 组，${source.visibleIds.size} 个可见标签，${ingredientCount} 种食材`,
  };
}

export const ingredientTagFilterCheck: ReleaseCheck = {
  id: "tag-filter/ingredients",
  run: (release) =>
    checkIngredientTagFilter({
      tags: release.dataset.gameplayTags.tags,
      records: release.dataset.catalog.items.filter(hasCatalogItemDetail),
    }),
};
