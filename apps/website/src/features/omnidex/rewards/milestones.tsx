import type { RewardAmount } from "@/features/entry-relations/reward-data";
import { Rewards } from "@/features/entry-relations/reward-item";
import { m } from "@/paraglide/messages.js";
import { milestoneAnchor } from "@/features/seasons/search";
import { useAnchorHash } from "@/features/wiki-pages/detail-page/use-reading-section";
import { categoryAnchor, rewardCategoryLabels, rewardThreshold, seasonRewardLabel } from "./labels";
import type { CategoryTier } from "./data";

type Tier = Pick<CategoryTier, "id" | "threshold"> &
  Partial<Pick<CategoryTier, "category">> & { rewards: RewardAmount[] };

export function Milestones({
  tiers,
  seasonName,
  seasonId,
}: {
  tiers: Tier[];
  seasonName?: string;
  seasonId?: number;
}) {
  const hash = useAnchorHash();
  return (
    <ul className="@container grid grid-cols-[fit-content(40%)_minmax(0,1fr)] gap-x-2 divide-y divide-dashed divide-border @sm/page:gap-x-3">
      {tiers.map(({ id, category, threshold, rewards }) => {
        const anchor = category ? categoryAnchor(id) : milestoneAnchor(id, seasonId);
        return (
          <li
            key={id}
            id={anchor}
            tabIndex={-1}
            data-anchor-highlight=""
            className="col-span-full grid min-w-0 scroll-mt-4 grid-cols-subgrid items-center py-2"
          >
            <strong className="min-w-[clamp(4.25rem,25cqi,8rem)] type-name wrap-anywhere tabular-nums">
              {anchor === hash && (
                <span className="block type-caption text-link">
                  {category
                    ? rewardCategoryLabels[category]()
                    : seasonName && seasonRewardLabel(seasonName)}
                </span>
              )}
              {category
                ? rewardThreshold(category, threshold)
                : m.variety_count({ count: threshold })}
            </strong>
            <Rewards entries={rewards} hideSingleQuantity />
          </li>
        );
      })}
    </ul>
  );
}
