import type { HangoutSource } from "@loomix/schema/website-resources";
import { HandbookLink } from "../../handbook-link";
import { activityLocation } from "../../location";
import { hangoutRewardLocation } from "./location";
import { m } from "@/paraglide/messages.js";
import { formatProbability } from "@/features/localization/probability";
import { RelationQuantity } from "@/features/entry-relations/gameplay-relation-item";
import type { DetailField } from "@/features/wiki-pages/detail-page/field-model";
import { activityNames, outcomeLabels } from "./labels";

export function hangoutSourceField(itemId: number, sources: readonly HangoutSource[]): DetailField {
  return {
    kind: "content",
    wide: true,
    label: m.handbook_hangouts(),
    value: (
      <div className="flex flex-wrap items-start gap-x-4 gap-y-1">
        <ul className="grid min-w-0 gap-1">
          {sources.map((source) => (
            <li
              key={
                source.outcome === "participate"
                  ? source.outcome
                  : `${source.activities.join("-")}-${source.outcome}`
              }
              className="flex flex-wrap items-center gap-x-2"
            >
              <HandbookLink
                destination={hangoutRewardLocation(source, itemId)}
                label={
                  source.outcome === "participate"
                    ? m.hangout_treasure()
                    : m.hangout_result({
                        games: activityNames(source.activities),
                        result: outcomeLabels[source.outcome](),
                      })
                }
              />
              <span className="type-caption text-muted-foreground tabular-nums">
                <RelationQuantity value={source.quantity} />
                {source.outcome !== "participate" && source.probability < 1 && (
                  <> · {m.reward_probability({ value: formatProbability(source.probability) })}</>
                )}
              </span>
            </li>
          ))}
        </ul>
        <HandbookLink label={m.hangout_view_all()} destination={activityLocation("hangouts")} />
      </div>
    ),
  };
}
