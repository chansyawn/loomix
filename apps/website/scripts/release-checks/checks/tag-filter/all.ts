import { isListedItem } from "@loomix/schema/catalog";
import { createWebsiteTagIndex } from "../../../../src/features/omnidex/data/website-tags.ts";
import type { FilterOption } from "../../../../src/features/omnidex/filters/filter-types.ts";
import { createOmnidexTagFilter } from "../../../../src/features/omnidex/filters/tags.ts";
import type { ReleaseCheck, ReleaseCheckIssue, ReleaseCheckResult } from "../../types.ts";
import type { TagFilterInput } from "./types.ts";

export function checkAllTagFilter({ tags, records }: TagFilterInput): ReleaseCheckResult {
  const issues: ReleaseCheckIssue[] = [];
  const tagIndex = createWebsiteTagIndex(tags);
  const filter = createOmnidexTagFilter(tagIndex, records);
  const options = filter.options();
  const expected = new Set<number>();
  for (const record of records) {
    for (const id of record.tagIds) {
      for (const tag of tagIndex.ancestors(id)) expected.add(tag.id);
      const target = filter.visibleOption(id);
      if (target && !filter.matches(record.id, [target.value], "and"))
        issues.push({ path: `物品 ${record.id}`, message: `标签链接未命中来源物品：${id}` });
    }
  }
  const visible = new Set<number>();
  function checkBranch(nodes: readonly FilterOption[], parentId: number | null) {
    for (const node of nodes) {
      const id = Number(node.value);
      const path = `标签 ${id}`;
      if (!expected.has(id)) issues.push({ path, message: "没有图鉴物品命中" });
      if (visible.has(id)) issues.push({ path, message: "重复的筛选节点" });
      if (tagIndex.get(id).parentId !== parentId)
        issues.push({ path, message: "父级与客户端不符" });
      if (node.label !== tagIndex.get(id).displayName)
        issues.push({ path, message: "筛选名称与客户端显示名不符" });
      visible.add(id);
      if (node.children?.length) checkBranch(node.children, id);
    }
  }
  checkBranch(options, null);
  for (const id of expected)
    if (!visible.has(id))
      issues.push({
        path: `标签 ${id}`,
        message: `缺少图鉴筛选节点：${tagIndex.get(id).internalName}`,
      });

  return {
    issues,
    summary: `${options.length} 个根，${visible.size} 个可见标签，${records.length} 条图鉴物品`,
  };
}

export const allTagFilterCheck: ReleaseCheck = {
  id: "tag-filter/all",
  run: (release) =>
    checkAllTagFilter({
      tags: release.dataset.gameplayTags.tags,
      records: release.dataset.catalog.items.filter(isListedItem),
    }),
};
