import { isListedItem } from "@loomix/schema/catalog";
import { createGameplayTagIndex } from "@loomix/schema/gameplay-tags";
import { CATALOG_TAG_FILTER_POLICY } from "../../../../src/features/omnidex/data/tag-filter-policy.ts";
import {
  flattenFilterOptions,
  type FilterOption,
} from "../../../../src/features/omnidex/filter-types.ts";
import { createOmnidexTagFilter } from "../../../../src/features/omnidex/tags.ts";
import type { ReleaseCheck, ReleaseCheckIssue, ReleaseCheckResult } from "../../types.ts";
import type { TagFilterInput } from "./types.ts";

function checkSiblingLabels(
  nodes: readonly FilterOption[],
  parent: string | null,
  issues: ReleaseCheckIssue[],
): void {
  const seen = new Set<string>();
  for (const node of nodes) {
    if (seen.has(node.label))
      issues.push({ path: parent ?? "根", message: `同级重名：${node.label}` });
    seen.add(node.label);
    if (node.children?.length) checkSiblingLabels(node.children, node.label, issues);
  }
}

export function checkAllTagFilter({ tags, records }: TagFilterInput): ReleaseCheckResult {
  const issues: ReleaseCheckIssue[] = [];
  const tagIndex = createGameplayTagIndex(tags);
  const filter = createOmnidexTagFilter([...tags], tagIndex, records, CATALOG_TAG_FILTER_POLICY);
  const options = filter.options();
  const flattened = flattenFilterOptions(options);

  for (const name of CATALOG_TAG_FILTER_POLICY.rootNames) {
    const root = tags.find((tag) => tag.parentId === null && tag.internalName === name);
    if (!root) issues.push({ path: "gameplay-tags", message: `白名单根不存在：${name}` });
  }

  for (const option of flattened)
    if (!tagIndex.get(Number(option.value)).displayName)
      issues.push({
        path: `标签 ${option.value}`,
        message: `可见标签缺少客户端显示名：${option.label}`,
      });

  checkSiblingLabels(options, null, issues);

  return {
    issues,
    summary: `${options.length} 个根，${flattened.length} 个可见标签，${records.length} 条正式物品`,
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
