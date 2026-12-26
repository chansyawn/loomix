import type { RewardCategory } from "@loomix/schema/catalog";
import { m } from "@/paraglide/messages.js";
import type { RewardCollection } from "./data";

export const rewardCategoryLabels = {
  aquatic: m.reward_aquatic,
  coastal: m.reward_coastal,
  terrestrial: m.reward_land,
  furniture: m.nav_furniture,
  clothing: m.nav_clothing,
  crop: m.reward_crops,
  flower: m.reward_flowers,
  dish: m.nav_dishes,
} satisfies Record<RewardCategory, () => string>;
function countsPieces(category: RewardCategory | RewardCollection["memberKind"]) {
  return category === "furniture" || category === "clothing";
}
export function rewardThreshold(
  category: RewardCategory | RewardCollection["memberKind"],
  threshold: number,
) {
  return countsPieces(category)
    ? m.collection_size({ count: threshold })
    : m.variety_count({ count: threshold });
}
export function collectionRequirement(category: RewardCategory, count: number) {
  const format = countsPieces(category) ? m.collect_pieces : m.collect_varieties;
  return format({ category: rewardCategoryLabels[category](), count });
}
export function completionRequirement({ memberKind, members }: RewardCollection) {
  const count = members.length;
  if (!count) return m.members_unknown();
  return memberKind === "dish" ? m.dish_count({ count }) : rewardThreshold(memberKind, count);
}
export function seasonRewardLabel(name: string) {
  return `${name} · ${m.nav_creatures()}`;
}

export function rewardSearchLabel(scope: "categories" | "collections") {
  return scope === "collections" ? m.collection_reward_search() : m.category_reward_search();
}
export const categoryAnchor = (id: number) => `category-${id}`;
export const collectionAnchor = (id: number) => `collection-${id}`;

export function rewardItemLocation(scope: "collections" | "categories", itemId: number) {
  return {
    to: "/omnidex" as const,
    search: { view: "rewards" as const, scope, rewardIds: [String(itemId)] },
  };
}

export function rewardsLocation(scope: "categories" | "collections" = "collections", id?: number) {
  return {
    to: "/omnidex",
    search: { view: "rewards", scope },
    hash: id ? (scope === "categories" ? categoryAnchor(id) : collectionAnchor(id)) : undefined,
  } as const;
}
