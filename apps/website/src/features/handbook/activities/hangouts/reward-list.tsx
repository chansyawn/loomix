import { useRouterState } from "@tanstack/react-router";
import type { HangoutRewards } from "@loomix/schema/website-resources";
import { m } from "@/paraglide/messages.js";
import { getLocale } from "@/paraglide/runtime.js";
import { treasureAnchor } from "../../location";
import { RewardItems } from "../reward-items";
import { formatProbability } from "@/features/localization/probability";
import { cn } from "@/ui/lib/utils";
import { activityNames, outcomeLabels } from "./labels";

export function HangoutRewardContent({
  data: { matches, treasure },
  itemId,
}: {
  data: HangoutRewards;
  itemId?: number;
}) {
  const atTreasure = useRouterState({ select: (state) => state.location.hash === treasureAnchor });
  const matchItemId = atTreasure && treasure?.id === itemId ? undefined : itemId;
  return (
    <div className="@container grid gap-4 wrap-anywhere hyphens-auto">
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
                <RewardItems
                  items={match[outcome]}
                  showProbability={match[outcome].length > 1}
                  itemId={matchItemId}
                />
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
              showProbability={match.uniformMaterialChance === null && match.lose.length > 1}
              itemId={matchItemId}
            />
          </div>
        </section>
      ))}
      {treasure && (
        <section className="grid min-w-0 gap-1 not-first:border-t not-first:border-dashed not-first:pt-4">
          <h3
            id={treasureAnchor}
            data-current={atTreasure || undefined}
            className="w-fit type-name data-current:journal-marker"
          >
            {m.hangout_treasure()}
          </h3>
          <RewardItems items={[treasure]} showProbability={false} itemId={itemId} />
        </section>
      )}
    </div>
  );
}
