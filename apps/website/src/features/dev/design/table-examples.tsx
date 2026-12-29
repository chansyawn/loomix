import { useState } from "react";
import { GameplayRelationItem } from "@/features/entry-relations/gameplay-relation-item";
import { EntryLink } from "@/features/entry-relations/links";
import type { MiscellaneousItem } from "@/features/miscellaneous/model";
import { NeighborAvatarLink } from "@/features/neighbors/avatar-link";
import { Keepsakes, keepsakeLocation } from "@/features/neighbors/keepsakes";
import { itemLocation } from "@/features/omnidex/entry-location";
import { OmnidexNameCell } from "@/features/omnidex/table-columns";
import type { PlantsTab } from "@/features/plants/data";
import { keepsakeAnchor } from "@/features/seasons/search";
import { ComparisonTable } from "@/features/wiki-pages/comparison-table";
import { DetailSectionLink } from "@/features/wiki-pages/detail-page/use-detail-toc";
import { ResultsTable } from "@/features/wiki-pages/list-page/results-table";
import tableStyles from "@/features/wiki-pages/list-page/table.module.css";
import { TextCell } from "@/features/wiki-pages/list-page/table-columns";
import { m } from "@/paraglide/messages.js";
import { Skeleton } from "@/ui/components/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/ui/components/table";
import { ToggleGroup, ToggleGroupItem } from "@/ui/components/toggle-group";
import type { SeasonExample } from "./season-example";

const alignments = ["top", "baseline", "middle"] as const;

function itemName(item: MiscellaneousItem) {
  return (
    <EntryLink {...itemLocation(item)} className="inline-link wrap-anywhere whitespace-normal">
      {item.name}
    </EntryLink>
  );
}

export function TableExamples({
  rows,
  plants,
}: {
  rows?: MiscellaneousItem[];
  plants?: PlantsTab<"items">["rows"];
}) {
  const [align, setAlign] = useState<(typeof alignments)[number]>("baseline");
  if (!rows || !plants) return <Skeleton className="h-60" />;
  const header = (
    <TableRow>
      <TableHead scope="col">{m.name()}</TableHead>
      <TableHead scope="col">{m.label_description()}</TableHead>
    </TableRow>
  );
  const body = (results: boolean) => (
    <TableBody>
      {rows.map((item) => (
        <TableRow key={item.id}>
          <TableCell>{results ? <OmnidexNameCell record={item} /> : itemName(item)}</TableCell>
          <TableCell>
            <TextCell value={item.description} />
          </TableCell>
        </TableRow>
      ))}
    </TableBody>
  );
  return (
    <div className="grid items-start gap-4 @2xl/page:grid-cols-2 @6xl/page:grid-cols-[1fr_1fr_minmax(36rem,2fr)]">
      <div className="grid min-w-0 gap-2">
        <code className="flex min-h-8 items-center text-xs text-muted-foreground">Table</code>
        <Table aria-label="Table" className="table-fixed">
          <TableHeader>{header}</TableHeader>
          {body(false)}
        </Table>
      </div>
      <div className="grid min-w-0 gap-2">
        <code className="flex min-h-8 items-center text-xs text-muted-foreground">
          ResultsTable
        </code>
        <div
          className="@container -mx-1 overflow-auto px-1"
          data-scroll-restoration-id="design-table"
        >
          <div className={tableStyles.track}>
            <ResultsTable
              label="ResultsTable"
              columns={[
                { id: "name", width: "name" },
                { id: "description", width: "long" },
              ]}
              header={header}
            >
              {body(true)}
            </ResultsTable>
          </div>
        </div>
      </div>
      <div className="grid min-w-0 gap-2 @2xl/page:col-span-2 @6xl/page:col-span-1">
        <div className="flex min-h-8 flex-wrap items-center justify-between gap-2">
          <code className="text-xs text-muted-foreground">ComparisonTable</code>
          <ToggleGroup
            size="sm"
            aria-label="ComparisonTable align"
            value={[align]}
            onValueChange={([value]) => {
              const next = alignments.find((option) => option === value);
              if (next) setAlign(next);
            }}
          >
            {alignments.map((option) => (
              <ToggleGroupItem key={option} value={option}>
                {option}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>
        <ComparisonTable
          label="ComparisonTable"
          align={align}
          rows={plants}
          getKey={(item) => item.id}
          identity={{
            label: m.name(),
            width: "27%",
            paired: (item) => item.harvestCount !== null,
            render: (item) => (
              <GameplayRelationItem
                layout="inline"
                name={item.name}
                media={item.image}
                destination={itemLocation(item)}
              />
            ),
          }}
          columns={[
            {
              label: m.label_harvest_count(),
              shortLabel: m.harvest_count_short(),
              paired: true,
              width: "20%",
              render: (item) => item.harvestCount,
            },
            { label: m.label_description(), shortLabel: null, render: (item) => item.description },
          ]}
        />
      </div>
    </div>
  );
}

export function KeepsakeExamples({ example }: { example: SeasonExample }) {
  const { neighbor, entries } = example;
  const target = entries.at(-1);
  return (
    <Keepsakes
      entries={entries}
      name={neighbor.name}
      toolbar={
        target && (
          <>
            <NeighborAvatarLink
              neighbor={neighbor}
              destination={keepsakeLocation(neighbor.id, target.id)}
            />
            <DetailSectionLink
              section={keepsakeAnchor(target.id)}
              className="min-w-0 inline-link type-body wrap-anywhere"
            >
              {m.reward_tier({ rank: target.rank })} · {target.reward.item.name}
            </DetailSectionLink>
          </>
        )
      }
    />
  );
}
