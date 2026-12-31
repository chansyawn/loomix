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
import crops from "./crops.module.css";
import offers from "./offers.module.css";

export function OfferSkeletonRows({ count }: { count: number }) {
  return Array.from({ length: count }, (_, i) => (
    <TableRow key={i} aria-hidden>
      {["60%", "75%", "65%", "85%"].map((width) => (
        <TableCell key={width}>
          <Skeleton className="h-3" style={{ width }} />
        </TableCell>
      ))}
    </TableRow>
  ));
}

export function CropPlaceholder() {
  return (
    <div className="contents" role="status">
      <span className="sr-only">{m.loading()}</span>
      <div data-list-toolbar="" className={crops.cards} aria-hidden>
        {[0, 1, 2].map((i) => (
          <div key={i} className={crops.card}>
            <Skeleton className={crops.image} />
            <Skeleton className="my-1 h-3 w-10 max-w-full" />
            <div className={crops.best}>
              <Skeleton className="h-4 w-16 max-w-full" />
            </div>
            <div className={crops.range}>
              <span>{m.market_range()}</span>
              <Skeleton className="my-1 h-2.5 w-8" />
            </div>
          </div>
        ))}
      </div>
      <div aria-hidden className="flex h-7 items-center justify-between gap-3">
        <Skeleton className="h-4 w-1/2 max-w-52" />
        <Skeleton className="size-7 @lg/page:w-24" />
      </div>
      <Table aria-hidden className={offers.table} containerProps={{ className: offers.page }}>
        <colgroup>
          <col />
          <col />
          <col />
          <col />
        </colgroup>
        <TableHeader>
          <TableRow>
            <TableHead colSpan={4}>
              <Skeleton className="h-8" />
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <OfferSkeletonRows count={6} />
        </TableBody>
      </Table>
    </div>
  );
}
