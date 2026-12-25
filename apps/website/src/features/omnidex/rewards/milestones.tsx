import type { RewardAmount } from "@/features/entry-relations/reward-data";
import { Rewards } from "@/features/entry-relations/reward-item";
import { m } from "@/paraglide/messages.js";
import { milestoneAnchor } from "@/features/seasons/search";
import { useAnchorHash } from "@/features/wiki-pages/detail-page/use-reading-section";
import { categoryAnchor, rewardCategoryLabels, rewardThreshold } from "./labels";
import type { CategoryTier } from "./data";

type Tier = Pick<CategoryTier, "id" | "threshold"> &
  Partial<Pick<CategoryTier, "category">> & { rewards: RewardAmount[] };

export function Milestones({ tiers, seasonName }: { tiers: Tier[]; seasonName?: string }) {
  const hash = useAnchorHash();
  return (
    <ul className="divide-y divide-border">
      {tiers.map(({ id, category, threshold, rewards }) => {
        const anchor = category ? categoryAnchor(id) : milestoneAnchor(id);
        return (
          <li
            key={id}
            id={anchor}
            tabIndex={-1}
            data-anchor-highlight=""
            className="grid min-w-0 scroll-mt-4 items-center gap-x-4 gap-y-2 py-3 @xs:grid-cols-[minmax(6rem,22%)_1fr]"
          >
            <strong className="type-name wrap-anywhere tabular-nums">
              {anchor === hash && (
                <span className="block type-caption text-link">
                  {category
                    ? rewardCategoryLabels[category]()
                    : [seasonName, m.nav_creatures()].filter(Boolean).join(" · ")}
                </span>
              )}
              {category
                ? rewardThreshold(category, threshold)
                : m.variety_count({ count: threshold })}
            </strong>
            <Rewards entries={rewards} />
          </li>
        );
      })}
    </ul>
  );
}
