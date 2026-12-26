import type { RewardItem } from "@/features/entry-relations/reward-data";
import { RewardLink } from "@/features/entry-relations/reward-item";

export const exclusiveAnchor = (id: number) => `exclusive-${id}`;

export function ExclusiveLink({ item }: { item: RewardItem }) {
  return (
    <div
      id={exclusiveAnchor(item.id)}
      tabIndex={-1}
      data-anchor-highlight=""
      className="w-fit max-w-full min-w-0 rounded-md"
    >
      <RewardLink item={item} layout="primary" />
    </div>
  );
}
