import type { RewardAmount } from "@/features/entry-relations/reward-data";
import { RewardLink, Rewards } from "@/features/entry-relations/reward-item";
import { m } from "@/paraglide/messages.js";
import { milestoneAnchor } from "@/features/seasons/search";
import { useAnchorHash } from "@/features/wiki-pages/detail-page/use-reading-section";
import { cn } from "@/ui/lib/utils";
import { categoryAnchor, rewardCategoryLabels, rewardThreshold, seasonRewardLabel } from "./labels";
import type { CategoryTier } from "./data";

type Tier = Pick<CategoryTier, "id" | "threshold"> &
  Partial<Pick<CategoryTier, "category">> & { rewards: RewardAmount[] };

export function Milestones({
  tiers,
  seasonName,
  seasonId,
  detailed = false,
}: {
  tiers: Tier[];
  seasonName?: string;
  seasonId?: number;
  detailed?: boolean;
}) {
  const hash = useAnchorHash();
  return (
    <ul className="@container grid grid-cols-[fit-content(40%)_minmax(0,1fr)] gap-x-2 divide-y divide-dashed divide-border @sm/page:gap-x-3">
      {tiers.map(({ id, category, threshold, rewards }) => {
        const anchor = category ? categoryAnchor(id) : milestoneAnchor(id, seasonId);
        const multiple = detailed && rewards.length > 1;
        return (
          <li
            key={id}
            id={anchor}
            tabIndex={-1}
            data-anchor-highlight=""
            className={cn(
              "col-span-full grid min-w-0 scroll-mt-4 grid-cols-subgrid items-center py-2",
              detailed && "py-3",
              multiple && "items-start",
            )}
          >
            <strong
              className={cn(
                "min-w-[clamp(4.25rem,25cqi,8rem)] type-name wrap-anywhere tabular-nums",
                multiple && "pt-2",
              )}
            >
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
            {multiple ? (
              <div className="flex min-w-0 flex-wrap items-start gap-3">
                {rewards.map(({ item, quantity }) => (
                  <div
                    key={item.id}
                    className="max-w-full min-w-0 flex-[1_1_max-content] first:basis-full"
                  >
                    <RewardLink
                      item={item}
                      quantity={quantity === 1 ? undefined : quantity}
                      layout="primary"
                    />
                  </div>
                ))}
              </div>
            ) : (
              <Rewards entries={rewards} hideSingleQuantity />
            )}
          </li>
        );
      })}
    </ul>
  );
}
