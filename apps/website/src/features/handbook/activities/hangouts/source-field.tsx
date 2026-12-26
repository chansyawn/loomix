import type { HangoutSource } from "@loomix/schema/website-resources";
import { EntryLink } from "@/features/entry-relations/links";
import { activityLocation, treasureAnchor } from "../../location";
import { m } from "@/paraglide/messages.js";
import { formatProbability } from "@/features/localization/probability";
import { RelationQuantity } from "@/features/entry-relations/gameplay-relation-item";
import type { DetailField } from "@/features/wiki-pages/detail-page/field-model";
import { activityNames, outcomeLabels } from "./labels";
import { HangoutRewardsButton } from "./trigger";

export function hangoutSourceField(itemId: number, sources: readonly HangoutSource[]): DetailField {
  return {
    kind: "content",
    wide: true,
    label: m.handbook_hangouts(),
    value: (
      <div className="flex flex-wrap items-start gap-x-4 gap-y-1">
        <ul className="grid min-w-0 gap-1 py-1">
          {sources.map((source) => (
            <li
              key={
                source.outcome === "participate"
                  ? source.outcome
                  : `${source.activities.join("-")}-${source.outcome}`
              }
              className="flex flex-wrap items-baseline gap-x-2"
            >
              <EntryLink
                {...activityLocation("hangouts", { item: itemId })}
                hash={source.outcome === "participate" ? treasureAnchor : undefined}
                className="link-label"
              >
                {source.outcome === "participate"
                  ? m.hangout_treasure()
                  : m.hangout_result({
                      games: activityNames(source.activities),
                      result: outcomeLabels[source.outcome](),
                    })}
              </EntryLink>
              <span className="type-caption text-muted-foreground tabular-nums">
                <RelationQuantity value={source.quantity} />
                {source.outcome !== "participate" && source.probability < 1 && (
                  <> · {m.reward_probability({ value: formatProbability(source.probability) })}</>
                )}
              </span>
            </li>
          ))}
        </ul>
        <HangoutRewardsButton from="item" itemId={itemId} />
      </div>
    ),
  };
}
