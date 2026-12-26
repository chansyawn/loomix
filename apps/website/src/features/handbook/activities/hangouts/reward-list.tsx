import { useRouterState } from "@tanstack/react-router";
import type { HangoutRewards } from "@loomix/schema/website-resources";
import { m } from "@/paraglide/messages.js";
import { getLocale } from "@/paraglide/runtime.js";
import { treasureAnchor } from "../../location";
import { RewardItems } from "../reward-items";
import { formatProbability } from "@/features/localization/probability";
import { useResource } from "@/features/resources/use-resource";
import { readWebsiteView } from "@/features/resources/views";
import { cn } from "@/ui/lib/utils";
import { Button } from "@/ui/components/button";
import { activityNames, outcomeLabels } from "./labels";

type ListProps = { itemId?: number; close: () => void };

function loadRewards() {
  return readWebsiteView<HangoutRewards>("handbook/hangouts");
}

function revealReward(list: HTMLDivElement | null) {
  list?.querySelector("[data-current]")?.scrollIntoView({ block: "nearest" });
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
  return <HangoutRewardContent data={resource.value} {...props} />;
}

export function HangoutRewardContent({
  data: { matches, treasure },
  ...props
}: {
  data: HangoutRewards;
  itemId?: number;
  close?: () => void;
}) {
  const atTreasure = useRouterState({ select: (state) => state.location.hash === treasureAnchor });
  return (
    <div
      ref={props.close ? revealReward : undefined}
      className="@container grid gap-4 wrap-anywhere hyphens-auto"
    >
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
                  {...props}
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
              {...props}
            />
          </div>
        </section>
      ))}
      {treasure && (
        <section className="grid min-w-0 gap-1 not-first:border-t not-first:border-dashed not-first:pt-4">
          <h3
            id={props.close ? undefined : treasureAnchor}
            data-current={(!props.close && atTreasure) || undefined}
            className="w-fit type-name data-current:journal-marker"
          >
            {m.hangout_treasure()}
          </h3>
          <RewardItems items={[treasure]} showProbability={false} {...props} />
        </section>
      )}
    </div>
  );
}
