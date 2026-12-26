import type { RewardAmount } from "@/features/entry-relations/reward-data";
import { RewardLink, Rewards } from "@/features/entry-relations/reward-item";
import { m } from "@/paraglide/messages.js";
import type { Season } from "@/features/seasons/data";
import { milestoneAnchor } from "@/features/seasons/search";
import { useAnchorHash } from "@/features/wiki-pages/detail-page/use-reading-section";
import { HintTooltip } from "@/ui/components/tooltip";
import { cn } from "@/ui/lib/utils";
import { categoryAnchor, rewardCategoryLabels, rewardThreshold, seasonRewardLabel } from "./labels";
import type { CategoryTier } from "./data";

type Tier = Pick<CategoryTier, "id" | "threshold"> &
  Partial<Pick<CategoryTier, "category">> & { rewards: RewardAmount[] };

function MilestoneRewards({
  rewards,
  limitedTitleIds,
  large,
}: {
  rewards: RewardAmount[];
  limitedTitleIds?: number[];
  large: boolean;
}) {
  const limited: RewardAmount[] = [];
  const regular: RewardAmount[] = [];
  for (const reward of rewards) {
    if (limitedTitleIds?.includes(reward.item.id)) limited.push(reward);
    else regular.push(reward);
  }
  function group(entries: RewardAmount[]) {
    if (!large) return <Rewards entries={entries} hideSingleQuantity />;
    return (
      <div className="flex min-w-0 flex-wrap items-start gap-3">
        {entries.map(({ item, quantity }) => (
          <div key={item.id} className="max-w-full min-w-0 flex-[1_1_max-content]">
            <RewardLink
              item={item}
              quantity={quantity === 1 ? undefined : quantity}
              layout="primary"
            />
          </div>
        ))}
      </div>
    );
  }
  if (!limited.length) return group(regular);
  return (
    <div className="grid min-w-0 gap-1.5">
      {!!regular.length && group(regular)}
      <div className="grid min-w-0 gap-0.5">
        <span className="type-caption text-muted-foreground">
          <HintTooltip label={m.season_limited()} content={m.season_title_deadline()} />
        </span>
        {group(limited)}
      </div>
    </div>
  );
}

export function Milestones({
  tiers,
  season,
  detailed = false,
}: {
  tiers: Tier[];
  season?: Pick<Season, "id" | "name" | "limitedTitleIds">;
  detailed?: boolean;
}) {
  const hash = useAnchorHash();
  return (
    <ul className="@container grid grid-cols-[fit-content(40%)_minmax(0,1fr)] gap-x-2 divide-y divide-dashed divide-border @sm/page:gap-x-3">
      {tiers.map(({ id, category, threshold, rewards }) => {
        const anchor = category
          ? categoryAnchor(id)
          : milestoneAnchor(id, detailed ? undefined : season?.id);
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
                    : season && seasonRewardLabel(season.name)}
                </span>
              )}
              {category
                ? rewardThreshold(category, threshold)
                : m.variety_count({ count: threshold })}
            </strong>
            <MilestoneRewards
              rewards={rewards}
              limitedTitleIds={season?.limitedTitleIds}
              large={multiple}
            />
          </li>
        );
      })}
    </ul>
  );
}
