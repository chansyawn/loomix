import { EntryLink } from "@/features/entry-relations/links";
import type { MiscellaneousItem } from "@/features/miscellaneous/model";
import { NeighborAvatarLink } from "@/features/neighbors/avatar-link";
import { Keepsakes, keepsakeLocation } from "@/features/neighbors/keepsakes";
import { itemLocation } from "@/features/omnidex/entry-location";
import { OmnidexNameCell } from "@/features/omnidex/table-columns";
import type { PlantsTab } from "@/features/plants/data";
import { keepsakeAnchor } from "@/features/seasons/search";
import { DetailComparison } from "@/features/wiki-pages/detail-page/comparison";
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
import type { SeasonExample } from "./season-example";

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
        <code className="text-xs text-muted-foreground">Table</code>
        <Table aria-label="Table" className="table-fixed">
          <TableHeader>{header}</TableHeader>
          {body(false)}
        </Table>
      </div>
      <div className="grid min-w-0 gap-2">
        <code className="text-xs text-muted-foreground">ResultsTable</code>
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
        <code className="text-xs text-muted-foreground">DetailComparison</code>
        <DetailComparison
          label="DetailComparison"
          rows={plants}
          getKey={(item) => item.id}
          identity={{ label: m.name(), width: "27%", render: itemName }}
          columns={[
            {
              label: m.label_harvest_count(),
              shortLabel: m.harvest_count_short(),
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
