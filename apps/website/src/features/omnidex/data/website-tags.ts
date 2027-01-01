import { createGameplayTagIndex, type GameplayTag } from "@loomix/schema/gameplay-tags";

// 筛选入口需要在切换语言后仍然可用。缺译节点也保留在原始路径中供祖先匹配。
export function createWebsiteTagIndex(
  tags: readonly GameplayTag[],
  translatedIds?: ReadonlySet<number>,
) {
  return {
    ...createGameplayTagIndex(tags),
    isFilterable: (tag: GameplayTag): tag is GameplayTag & { displayName: string } =>
      !!tag.displayName && (translatedIds?.has(tag.id) ?? true),
  };
}

export type WebsiteTagIndex = ReturnType<typeof createWebsiteTagIndex>;
