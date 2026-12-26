import type { HangoutRewards } from "@loomix/schema/website-resources";
import { m } from "@/paraglide/messages.js";
import { getLocale } from "@/paraglide/runtime.js";
import { GameplayRelationItem } from "@/features/entry-relations/gameplay-relation-item";
import { formatProbability } from "@/features/localization/probability";
import { omnidexEntryLocation } from "@/features/omnidex/entry-location";
import { useResource } from "@/features/resources/use-resource";
import { readWebsiteView } from "@/features/resources/views";
import { Button } from "@/ui/components/button";
import { cn } from "@/ui/lib/utils";
import { activityNames, outcomeLabels } from "./labels";

type ListProps = { itemId?: number; close: () => void };
type Reward = NonNullable<HangoutRewards["treasure"]>;

function loadRewards() {
  return readWebsiteView<HangoutRewards>("starsea/hangout-rewards");
}

function revealReward(list: HTMLDivElement | null) {
  list?.querySelector("[data-current]")?.scrollIntoView({ block: "nearest" });
}

function RewardItems({
  items,
  itemId,
  close,
  uniformChance,
}: ListProps & { items: readonly Reward[]; uniformChance?: number | null }) {
  return (
    <ul
      className={cn(
        "-mx-2.5 grid min-w-0",
        items.length > 1 && "gap-x-1 @2xs:grid-cols-2 @min-[29rem]:grid-cols-3",
      )}
    >
      {items.map((reward) => {
        const current = reward.id === itemId;
        return (
          <li
            key={reward.id}
            data-current={current || undefined}
            className="min-w-0 rounded-lg data-current:bg-(--control-selected)"
          >
            <GameplayRelationItem
              name={reward.name}
              media={reward.image}
              rarity={reward.rarity}
              quantity={reward.quantity}
              lines="all"
              note={
                !uniformChance && reward.probability < 1
                  ? formatProbability(reward.probability)
                  : undefined
              }
              destination={{
                ...omnidexEntryLocation(reward),
                onClick: (event) => {
                  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                  if (current) event.preventDefault();
                  close();
                },
              }}
            />
          </li>
        );
      })}
    </ul>
  );
}

export function HangoutRewardList(props: ListProps) {
  const resource = useResource(loadRewards);
  if (!resource || resource.status === "loading")
    return (
      <p role="status" className="py-6 text-center">
        {m.loading()}
      </p>
    );
  if (resource.status === "error")
    return (
      <div className="flex flex-wrap items-center justify-center gap-2 py-6">
        <p role="alert">{m.hangout_rewards_error()}</p>
        <Button onClick={resource.retry}>{m.retry()}</Button>
      </div>
    );
  const { matches, treasure } = resource.value;
  return (
    <div ref={revealReward} className="@container grid gap-4 wrap-anywhere hyphens-auto">
      {matches.map((match) => (
        <section
          key={match.activities.join("-")}
          className="grid min-w-0 gap-2 not-first:border-t not-first:border-dashed not-first:pt-4"
        >
          <h3 className="type-name">{activityNames(match.activities)}</h3>
          <div className="grid gap-x-6 gap-y-2 @2xs:grid-cols-2">
            {(["win", "draw"] as const).map((outcome) => (
              <div
                key={outcome}
                className={cn("min-w-0", match[outcome].length > 1 && "col-span-full")}
              >
                <h4 className="type-caption text-muted-foreground">{outcomeLabels[outcome]()}</h4>
                <RewardItems items={match[outcome]} {...props} />
              </div>
            ))}
          </div>
          <div className="min-w-0">
            <div className="mb-1 flex flex-wrap items-baseline gap-x-3 gap-y-1 type-caption text-muted-foreground">
              <h4>{outcomeLabels.lose()}</h4>
              {match.uniformMaterialChance !== null && (
                <p className="tabular-nums">
                  {m.hangout_equal_materials({
                    count: match.lose.length.toLocaleString(getLocale()),
                    chance: formatProbability(match.uniformMaterialChance),
                  })}
                </p>
              )}
            </div>
            <RewardItems
              items={match.lose}
              uniformChance={match.uniformMaterialChance}
              {...props}
            />
          </div>
        </section>
      ))}
      {treasure && (
        <section className="grid min-w-0 gap-1 not-first:border-t not-first:border-dashed not-first:pt-4">
          <h3 className="type-name">{m.hangout_treasure()}</h3>
          <RewardItems items={[treasure]} {...props} />
        </section>
      )}
    </div>
  );
}
