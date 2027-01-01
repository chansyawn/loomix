import { useLayoutEffect, useRef } from "react";
import type { MarketOffer } from "@loomix/schema/market";
import { m } from "@/paraglide/messages.js";
import { numbers } from "@/features/localization/number";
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
import { VirtualTableBody } from "@/features/wiki-pages/list-page/virtual-table-body";
import { Money } from "@/features/shops/price-values";
import type { OfferList } from "./use-offers";
import type { SelectedItem } from "./format";
import { ContactCells } from "./contact";
import { Skeleton } from "@/ui/components/skeleton";
import { CropPrice } from "./prices";
import { useCooldown } from "./refresh";
import { useSeenTimes } from "./seen-time";
import styles from "./offers.module.css";

function dialogViewport(body: HTMLTableSectionElement) {
  const table = body.closest<HTMLDivElement>('[data-slot="table-container"]');
  return table && getComputedStyle(table).overflowY === "visible"
    ? body.closest<HTMLDivElement>(`.${styles.dialog}`)
    : table;
}

const offerKey = (offer: MarketOffer) => offer.uid;

function OfferCells({
  item,
  offer,
  until,
  seen,
}: {
  item: SelectedItem;
  offer: MarketOffer;
  until: string;
  seen?: string;
}) {
  return (
    <>
      <TableCell className={styles.amount}>
        {item.category === "crops" ? (
          <CropPrice crop={item} amount={offer.price} coin />
        ) : item.currency ? (
          <Money currency={item.currency} amount={offer.price} />
        ) : (
          numbers().format(offer.price)
        )}
      </TableCell>
      <ContactCells offer={offer} until={until} />
      <TableCell>
        {seen ? (
          <time dateTime={offer.lastSeenAt} className="text-muted-foreground tabular-nums">
            {seen}
          </time>
        ) : (
          "—"
        )}
      </TableCell>
    </>
  );
}

function emptyOfferLabel({ item, count, board }: OfferList) {
  if (item.category === "crops") return m.market_no_offer();
  if (count !== null) return m.market_no_shares();
  return board.canRefresh ? m.market_unchecked_shares() : m.market_refresh_unavailable();
}

function OfferStatus({ list, showAll }: { list: OfferList; showAll: () => void }) {
  const { result, codes, hasOffers, refresh } = list;
  const filtered = codes && hasOffers;
  const crop = list.item.category === "crops";
  const noCode = crop ? m.market_no_code_offer : m.market_no_code_shares;
  const error = crop ? m.market_offers_error : m.market_shares_error;
  // 首次补采失败时重试补采，已有报价的明细读取失败只重读明细。
  const failure = hasOffers ? result?.status : refresh.error;
  const retry = hasOffers ? result?.retry : refresh.submit;
  const cooling = useCooldown(refresh.error && !hasOffers ? list.availableAt : 0) > 0;
  return (
    <div
      role="status"
      className="flex min-h-24 flex-wrap items-center justify-center gap-2 type-body text-muted-foreground"
    >
      {(!hasOffers && !refresh.error) || result?.data ? (
        <>
          <span>{filtered ? noCode() : emptyOfferLabel(list)}</span>
          {filtered && (
            <Button size="sm" onClick={showAll}>
              {m.market_all()}
            </Button>
          )}
        </>
      ) : (
        <>
          {failure === 429
            ? m.market_slow()
            : failure === 403
              ? m.market_details_unavailable()
              : error()}
          {failure && (failure >= 500 || failure === 429) && (
            <Button size="sm" onClick={retry} disabled={result?.limited || cooling}>
              {m.retry()}
            </Button>
          )}
        </>
      )}
    </div>
  );
}

const maxSkeletonRows = 6;

function OfferSkeletonRows({ count }: { count: number }) {
  return Array.from({ length: count }, (_, i) => (
    <TableRow key={i} aria-hidden>
      {["60%", "65%", "75%", "70%"].map((width) => (
        <TableCell key={width}>
          <Skeleton className="h-3" style={{ width }} />
        </TableCell>
      ))}
    </TableRow>
  ));
}

function OfferColumns({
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
          <TableHead scope="col">{m.market_seen()}</TableHead>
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

export function OfferTable({
  list,
  onSort,
  showAll,
  inDialog = false,
}: {
  list: OfferList;
  onSort: () => void;
  showAll: () => void;
  inDialog?: boolean;
}) {
  const { item, offers, ascending, loading, until } = list;
  const times = useSeenTimes(offers);
  const skeletonRows = inDialog
    ? maxSkeletonRows
    : Math.max(3, Math.min(maxSkeletonRows, list.count ?? 0));

  return (
    <Table
      aria-label={item.name}
      aria-rowcount={offers?.length ? offers.length + 1 : undefined}
      aria-busy={loading || list.refresh.pending || list.result?.updating}
      className={styles.table}
      containerProps={{ className: inDialog ? styles.scroll : styles.page }}
    >
      <OfferColumns crop={item.category === "crops"} ascending={ascending} onSort={onSort} />
      {!loading && offers?.length ? (
        <VirtualTableBody
          key={list.key}
          rows={offers}
          getKey={offerKey}
          restoreLinks={false}
          viewport={inDialog ? dialogViewport : undefined}
          renderCells={(offer) => (
            <OfferCells
              item={item}
              offer={offer}
              until={until}
              seen={times.get(offer.lastSeenAt)}
            />
          )}
        />
      ) : (
        <TableBody>
          {loading ? (
            <OfferSkeletonRows count={skeletonRows} />
          ) : (
            <TableRow>
              <TableCell colSpan={4}>
                <OfferStatus list={list} showAll={showAll} />
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      )}
    </Table>
  );
}
