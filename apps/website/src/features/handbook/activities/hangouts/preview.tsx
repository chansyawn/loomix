import type { HangoutRewards } from "@loomix/schema/website-resources";
import { RelationQuantity } from "@/features/entry-relations/gameplay-relation-item";
import { EntryLink } from "@/features/entry-relations/links";
import { useResource } from "@/features/resources/use-resource";
import { readWebsiteView } from "@/features/resources/views";
import { m } from "@/paraglide/messages.js";
import { activityLocation } from "../../location";
import { PreviewStatus } from "../../preview-status";
import { matchHeadings, materialChance } from "./labels";

function loadHangouts() {
  return readWebsiteView<HangoutRewards>("handbook/hangouts");
}

function RewardSummary({ reward }: { reward: NonNullable<HangoutRewards["treasure"]> }) {
  return (
    <span>
      {reward.name} <RelationQuantity value={reward.quantity} />
    </span>
  );
}

export function HangoutPreview() {
  const data = useResource(loadHangouts);
  if (data?.status !== "ready") return <PreviewStatus resource={data} />;
  const { matches, treasure } = data.value;
  const destination = activityLocation("hangouts");
  return (
    <div className="grid min-w-0 gap-1.5">
      <div className="flex flex-wrap items-center justify-between gap-x-2">
        <h3 className="type-name">{m.hangout_rewards()}</h3>
        <EntryLink {...destination} className="inline-link py-1 type-caption">
          {m.hangout_view_all()}
        </EntryLink>
      </div>
      {matches.map((match) => {
        const headings = matchHeadings(match.activities);
        return (
          <div key={headings.games.anchor} className="grid min-w-0 gap-1">
            <h4 className="type-caption text-muted-foreground">{headings.games.label}</h4>
            <dl className="grid grid-cols-[fit-content(35%)_1fr] items-baseline gap-x-3 gap-y-1">
              {(["win", "draw", "lose"] as const).map((outcome) => {
                const rewards = match[outcome];
                const summary = outcome === "lose" ? materialChance(match) : null;
                return (
                  <div
                    key={outcome}
                    className="col-span-full grid grid-cols-subgrid items-baseline"
                  >
                    <dt>{headings[outcome].label}</dt>
                    <dd className="min-w-0 tabular-nums">
                      {summary ??
                        (rewards.length === 1 ? (
                          <RewardSummary reward={rewards[0]} />
                        ) : (
                          <EntryLink
                            {...destination}
                            hash={headings[outcome].anchor}
                            className="inline-link"
                          >
                            {m.entry_more({ label: m.reward_label(), count: rewards.length })}
                          </EntryLink>
                        ))}
                    </dd>
                  </div>
                );
              })}
            </dl>
          </div>
        );
      })}
      {treasure && (
        <div className="flex flex-wrap items-baseline gap-x-3">
          <h4 className="type-caption text-muted-foreground">{m.hangout_treasure()}</h4>
          <RewardSummary reward={treasure} />
        </div>
      )}
    </div>
  );
}
