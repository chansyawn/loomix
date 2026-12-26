import type { Catalog } from "@loomix/schema/catalog";
import type { RewardProjector } from "@/features/entry-relations/reward-data";
import { withCardAliases } from "../cards/data";

export function projectCollectionRewards(
  catalog: Catalog,
  { item, amount, cards }: RewardProjector,
) {
  return {
    collections: catalog.collections
      .filter((collection) => collection.completionRewards.length)
      .map((collection) => ({
        ...item(collection.id),
        memberKind: collection.memberKind,
        members: (collection.memberIds ?? []).map((id) =>
          withCardAliases(item(id), cards.byTarget.get(id) ?? []),
        ),
        rewards: collection.completionRewards.map(amount),
      })),
    categories: catalog.categoryRewards.map(({ id, category, threshold, rewards }) => ({
      id,
      category,
      threshold,
      rewards: rewards.map(amount),
    })),
  };
}
export type CollectionRewards = ReturnType<typeof projectCollectionRewards>;
export type RewardCollection = CollectionRewards["collections"][number];
export type CategoryTier = CollectionRewards["categories"][number];
