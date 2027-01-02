import { useLayoutEffect, useRef } from "react";
import { m } from "@/paraglide/messages.js";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/ui/components/table";
import { SortLabel, sortTriggerClass } from "@/features/wiki-pages/list-page/sort-label";
import { Skeleton } from "@/ui/components/skeleton";
import styles from "./offers.module.css";

export const maxSkeletonRows = 6;

export function OfferSkeletonRows({ count }: { count: number }) {
  return Array.from({ length: count }, (_, i) => (
    <TableRow key={i} aria-hidden>
      {["60%", "65%", "75%"].map((width) => (
        <TableCell key={width}>
          <Skeleton className="h-3" style={{ width }} />
        </TableCell>
      ))}
    </TableRow>
  ));
}

export function OfferColumns({
  crop,
  ascending,
  onSort,
}: {
  crop: boolean;
  ascending?: boolean;
  onSort?: () => void;
}) {
  const header = useRef<HTMLTableSectionElement>(null);
  useLayoutEffect(() => {
    const head = header.current;
    const container = head?.closest<HTMLElement>('[data-slot="table-container"]');
    if (!head || !container) return;
    // 长表头会换行，键盘向上移动时需为吸顶区域和焦点环留出空间。
    const measure = () => container.style.setProperty("--offer-head", `${head.offsetHeight}px`);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(head);
    return () => observer.disconnect();
  }, []);

  return (
    <>
      <colgroup>
        <col />
        <col />
        <col />
      </colgroup>
      <TableHeader ref={header}>
        <TableRow aria-rowindex={1}>
          <TableHead
            scope="col"
            aria-sort={crop ? (ascending ? "ascending" : "descending") : undefined}
          >
            {crop ? (
              <button
                type="button"
                className={sortTriggerClass}
                disabled={!onSort}
                title={ascending ? m.descending() : m.ascending()}
                onClick={() => {
                  // 仅在表头已吸顶时回到第一条报价，避免排序时把上方筛选器滚出视口。
                  const head = header.current;
                  const table = head?.closest("table");
                  if (
                    head &&
                    table &&
                    head.getBoundingClientRect().top > table.getBoundingClientRect().top
                  )
                    table.scrollIntoView({ block: "start", inline: "nearest" });
                  onSort?.();
                }}
              >
                <SortLabel direction={onSort && (ascending ? "asc" : "desc")} reserveIcon>
                  {m.market_buy()}
                </SortLabel>
              </button>
            ) : (
              m.shop_purchase_price()
            )}
          </TableHead>
          <TableHead colSpan={2} scope="colgroup" className={styles.compact}>
            {m.market_tap_to_copy()}
          </TableHead>
          <TableHead scope="col" className={styles.full}>
            {m.market_visit_code()}
          </TableHead>
          <TableHead scope="col" className={styles.full}>
            UID
          </TableHead>
        </TableRow>
      </TableHeader>
    </>
  );
}

export function CropTableSkeleton() {
  return (
    <Table inert aria-hidden className={styles.table} containerProps={{ className: styles.page }}>
      <OfferColumns crop />
      <TableBody>
        <OfferSkeletonRows count={maxSkeletonRows} />
      </TableBody>
    </Table>
  );
}
