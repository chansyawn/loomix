import { EntryLink } from "@/features/entry-relations/links";
import type { MiscellaneousItem } from "@/features/miscellaneous/model";
import { itemLocation } from "@/features/omnidex/entry-location";
import { OmnidexNameCell } from "@/features/omnidex/table-columns";
import { DetailComparison } from "@/features/wiki-pages/detail-page/comparison";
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

function itemName(item: MiscellaneousItem) {
  return (
    <EntryLink {...itemLocation(item)} className="inline-link wrap-anywhere whitespace-normal">
      {item.name}
    </EntryLink>
  );
}

export function TableExamples({ rows }: { rows?: MiscellaneousItem[] }) {
  if (!rows) return <Skeleton className="h-60" />;
  return (
    <div className="grid items-start gap-4 @2xl/page:grid-cols-2 @6xl/page:grid-cols-[1fr_1fr_minmax(36rem,2fr)]">
      {(["default", "results"] as const).map((variant) => (
        <div key={variant} className="grid min-w-0 gap-2">
          <code className="text-xs text-muted-foreground">{variant}</code>
          <Table variant={variant} aria-label={variant} className="table-fixed">
            <TableHeader>
              <TableRow>
                <TableHead scope="col">{m.name()}</TableHead>
                <TableHead scope="col">{m.label_description()}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((item) => (
                <TableRow key={item.id}>
                  <TableCell>
                    {variant === "results" ? <OmnidexNameCell record={item} /> : itemName(item)}
                  </TableCell>
                  <TableCell>
                    <TextCell value={item.description} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ))}
      <div className="grid min-w-0 gap-2 @2xl/page:col-span-2 @6xl/page:col-span-1">
        <code className="text-xs text-muted-foreground">comparison</code>
        <DetailComparison
          label="comparison"
          rows={rows}
          getKey={(item) => item.id}
          identity={{ label: m.name(), width: "32%", render: itemName }}
          columns={[{ label: m.label_description(), render: (item) => item.description }]}
        />
      </div>
    </div>
  );
}
