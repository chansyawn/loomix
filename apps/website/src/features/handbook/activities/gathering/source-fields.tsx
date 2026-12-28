import type { GatheringSource } from "@loomix/schema/website-resources";
import { ChevronDownIcon, ChevronUpIcon } from "lucide-react";
import { EntryLink } from "@/features/entry-relations/links";
import { RelationQuantity } from "@/features/entry-relations/gameplay-relation-item";
import { formatProbability } from "@/features/localization/probability";
import { omnidexEntryLocation, plantDropsAnchor } from "@/features/omnidex/entry-location";
import { ResourceImage } from "@/features/resources/resource-image";
import type { DetailField } from "@/features/wiki-pages/detail-page/field-model";
import { useReadingState } from "@/features/wiki-pages/detail-page/reading-state";
import { m } from "@/paraglide/messages.js";
import { Button } from "@/ui/components/button";
import { activityLabels } from "../model";
import { gatheringTitle } from "./labels";
import { DropChance } from "./rewards";
import { groupGathering } from "./search";
import { dropLocation, groupLocation } from "./location";

const initialCount = 4;

type SourceRow = { source: GatheringSource; outcomes: GatheringSource[] };

function SourceRows({ rows, explain }: { rows: SourceRow[]; explain: boolean }) {
  const first = rows[0]!.source;
  return (
    <div className="grid min-w-0 gap-0.5">
      <DropChance
        groups={rows.map(({ source }) => source)}
        explain={explain}
        subject={activityLabels[first.activity]()}
      />
      <ul className="grid min-w-0">
        {rows.map(({ source, outcomes }) => (
          <li
            key={source.id}
            className="flex min-h-8 flex-wrap items-start justify-between gap-x-3"
          >
            <EntryLink
              {...(source.activity === "felling"
                ? { ...omnidexEntryLocation(source), hash: plantDropsAnchor }
                : groupLocation(source))}
              className="inline-flex min-h-8 min-w-0 items-center gap-1.5 inline-link py-0.5"
            >
              {source.activity !== "digging" && source.image && (
                <ResourceImage
                  variant="sticker"
                  image={source.image}
                  alt=""
                  className="size-6 shrink-0"
                />
              )}
              {gatheringTitle(source)}
            </EntryLink>
            <div className="grid type-caption text-muted-foreground tabular-nums">
              {outcomes.map(({ quantity, probability }) => (
                <div key={quantity} className="flex min-h-8 items-center justify-end gap-2">
                  <RelationQuantity value={quantity} />
                  {probability !== null && (
                    <span className="min-w-14 text-end">{formatProbability(probability)}</span>
                  )}
                </div>
              ))}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function SourceList({ item, sources }: { item: number; sources: GatheringSource[] }) {
  const activity = sources[0]!.activity;
  const [expanded, setExpanded] = useReadingState("expanded", false, `sources-${activity}-${item}`);
  const rows = Array.from(groupGathering(sources, (source) => source.id).values(), (outcomes) => ({
    source: outcomes[0]!,
    outcomes,
  }));
  const visible = expanded ? rows : rows.slice(0, initialCount);
  const groups = groupGathering(visible, ({ source }) => source.probabilityReference);
  return (
    <div className="grid max-w-96 min-w-0 gap-1.5 py-1">
      {Array.from(groups, ([reason, entries], index) => (
        <SourceRows key={reason ?? "direct"} rows={entries} explain={index === 0} />
      ))}
      {rows.length > initialCount && (
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
          <Button
            size="sm"
            aria-expanded={expanded}
            className="-ms-2 h-auto min-h-8 max-w-full whitespace-normal"
            onClick={() => setExpanded(!expanded)}
          >
            {expanded ? <ChevronUpIcon aria-hidden /> : <ChevronDownIcon aria-hidden />}
            {expanded
              ? m.collapse()
              : m.entry_more({
                  label: activity === "felling" ? m.handbook_tree() : m.reward_label(),
                  count: rows.length,
                })}
          </Button>
          {activity === "felling" && (
            <EntryLink {...dropLocation(activity, item)} className="inline-link py-1 type-caption">
              {m.handbook_tree_comparison()}
            </EntryLink>
          )}
        </div>
      )}
    </div>
  );
}

export function gatheringSourceFields(item: number, sources?: GatheringSource[]): DetailField[] {
  if (!sources) return [];
  const byActivity = groupGathering(sources, (source) => source.activity);
  return Array.from(byActivity, ([activity, entries]) => ({
    kind: "content",
    wide: true,
    label: activityLabels[activity](),
    value: (
      <SourceList
        item={item}
        sources={entries.sort(
          (a, b) =>
            Number(!!a.probabilityReference) - Number(!!b.probabilityReference) ||
            (b.probability ?? 0) - (a.probability ?? 0),
        )}
      />
    ),
  }));
}
