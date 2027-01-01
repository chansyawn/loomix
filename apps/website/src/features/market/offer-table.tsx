import { useLayoutEffect, useRef } from "react";
import type { MarketOffer } from "@loomix/schema/market";
import { m } from "@/paraglide/messages.js";
import { getLocale } from "@/paraglide/runtime.js";
import { Button } from "@/ui/components/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/ui/components/table";
import { SortLabel, sortTriggerClass } from "@/features/wiki-pages/list-page/sort-label";
import { Money } from "@/features/shops/price-values";
import type { useOfferList } from "./data";
import type { SelectedItem } from "./format";
import { ContactCells } from "./contact";
import { ContactDeadline } from "./display";
import { Skeleton } from "@/ui/components/skeleton";
import { CropPrice } from "./prices";
import styles from "./offers.module.css";

type List = ReturnType<typeof useOfferList>;

function OfferRow({
  item,
  offer,
  until,
}: {
  item: SelectedItem;
  offer: MarketOffer;
  until: string;
}) {
  return (
    <TableRow>
      <TableCell className={styles.amount}>
        {item.category === "crops" ? (
          <CropPrice crop={item} amount={offer.price} coin />
        ) : item.currency ? (
          <Money currency={item.currency} amount={offer.price} />
        ) : (
          offer.price.toLocaleString(getLocale())
        )}
      </TableCell>
      <TableCell>
        <bdi>{offer.nickname}</bdi>
      </TableCell>
      <ContactCells offer={offer} until={until} />
    </TableRow>
  );
}

function OfferStatus({ list, showAll }: { list: List; showAll: () => void }) {
  const { result, codes, hasOffers } = list;
  const filtered = codes && hasOffers;
  const crop = list.item.category === "crops";
  const empty = crop ? m.market_no_offer : m.market_no_shares;
  const noCode = crop ? m.market_no_code_offer : m.market_no_code_shares;
  const error = crop ? m.market_offers_error : m.market_shares_error;
  return (
    <div
      role="status"
      className="flex min-h-24 flex-wrap items-center justify-center gap-2 type-body text-muted-foreground"
    >
      {result?.data ? (
        <>
          <span>{filtered ? noCode() : empty()}</span>
          {filtered && (
            <Button size="sm" onClick={showAll}>
              {m.market_all()}
            </Button>
          )}
        </>
      ) : (
        <>
          {result?.status === 429 ? m.market_slow() : error()}
          {result && (result.status === 429 || result.status >= 500) && (
            <Button size="sm" onClick={result.retry} disabled={result.limited}>
              {m.retry()}
            </Button>
          )}
        </>
      )}
    </div>
  );
}

const maxOfferSlots = 6;

export function offerSlots(count: number) {
  return Math.max(3, Math.min(maxOfferSlots, count));
}

function OfferSkeletonRows({ count }: { count: number }) {
  return Array.from({ length: count }, (_, i) => (
    <TableRow key={i} aria-hidden>
      {["60%", "75%", "65%", "85%"].map((width) => (
        <TableCell key={width}>
          <Skeleton className="h-3 in-[td:nth-child(n+3)]:mx-auto" style={{ width }} />
        </TableCell>
      ))}
    </TableRow>
  ));
}

function OfferColumns({
  crop,
  ascending,
  until,
  onSort,
}: {
  crop: boolean;
  ascending?: boolean;
  until?: string;
  onSort?: () => void;
}) {
  const header = useRef<HTMLTableSectionElement>(null);
  const deadline = until ? <ContactDeadline until={until} /> : <span className="size-6 shrink-0" />;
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
        <col />
      </colgroup>
      <TableHeader ref={header}>
        <TableRow>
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
                  // 只有表头单元格吸顶。按表头原位置滚动，已在表格开头时保持页面不动。
                  header.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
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
          <TableHead scope="col">{m.market_nickname()}</TableHead>
          <TableHead colSpan={2} scope="colgroup" className={styles.compact}>
            <span className="inline-flex items-center">
              {m.market_tap_to_copy()}
              {deadline}
            </span>
          </TableHead>
          <TableHead scope="col" className={styles.full}>
            {m.market_visit_code()}
          </TableHead>
          <TableHead scope="col" className={styles.full}>
            <span className="inline-flex items-center">
              UID
              {deadline}
            </span>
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
        <OfferSkeletonRows count={maxOfferSlots} />
      </TableBody>
    </Table>
  );
}

export function OfferTable({
  list,
  onSort,
  showAll,
  slots,
}: {
  list: List;
  onSort: () => void;
  showAll: () => void;
  slots?: number;
}) {
  const { item, offers, ascending, result, until } = list;
  const loading = !result;

  return (
    <Table
      aria-label={item.name}
      aria-busy={loading}
      className={styles.table}
      containerProps={{
        className: slots ? styles.scroll : styles.page,
        style: slots
          ? { height: `calc(var(--offer-head) + ${slots} * var(--offer-row))` }
          : undefined,
      }}
    >
      <OfferColumns
        crop={item.category === "crops"}
        ascending={ascending}
        until={until}
        onSort={onSort}
      />
      <TableBody key={list.key}>
        {loading ? (
          <OfferSkeletonRows count={slots ?? offerSlots(list.count)} />
        ) : offers?.length ? (
          offers.map((offer) => (
            <OfferRow key={offer.uid} item={item} offer={offer} until={until} />
          ))
        ) : (
          <TableRow>
            <TableCell colSpan={4}>
              <OfferStatus list={list} showAll={showAll} />
            </TableCell>
          </TableRow>
        )}
      </TableBody>
    </Table>
  );
}
