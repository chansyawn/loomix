import { useId, useRef, useState, type ReactNode } from "react";
import type { MarketOffer } from "@loomix/schema/market";
import { m } from "@/paraglide/messages.js";
import { getLocale } from "@/paraglide/runtime.js";
import { Button } from "@/ui/components/button";
import { CheckboxField } from "@/ui/components/checkbox";
import { Skeleton } from "@/ui/components/skeleton";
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
import type { OfferSource, useOfferList } from "./data";
import type { SelectedItem } from "./format";
import { ContactCells, ContactDetails } from "./contact";
import { RefreshOffer } from "./refresh";
import { CropPrice } from "./prices";
import styles from "./offers.module.css";

type List = ReturnType<typeof useOfferList>;

export function OfferControls({
  source,
  codes,
  onCodes,
  children,
}: {
  source: OfferSource;
  codes: boolean;
  onCodes: (checked: boolean) => void;
  children?: ReactNode;
}) {
  return (
    <div
      data-list-toolbar=""
      className="flex min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-1.5"
    >
      {children}
      <div
        className={`flex min-w-0 flex-auto flex-wrap items-center justify-between gap-x-3 gap-y-1.5 ${children ? "sm:flex-initial" : ""}`}
      >
        <CheckboxField inline className="w-fit" checked={codes} onCheckedChange={onCodes}>
          {m.market_only_code()}
        </CheckboxField>
        <RefreshOffer {...source} labelled />
      </div>
    </div>
  );
}

function OfferRow({
  item,
  offer,
  until,
}: {
  item: SelectedItem;
  offer: MarketOffer;
  until: string;
}) {
  const [expanded, setExpanded] = useState<"open" | "error">();
  const detailsId = useId();
  return (
    <>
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
          <button
            type="button"
            className="min-h-7 max-w-full cursor-pointer inline-link rounded-sm text-start wrap-anywhere focus-visible:control-focus"
            aria-expanded={!!expanded}
            aria-controls={expanded ? detailsId : undefined}
            onClick={() => setExpanded(expanded ? undefined : "open")}
          >
            <bdi>{offer.nickname}</bdi>
          </button>
        </TableCell>
        <ContactCells
          offer={offer}
          until={until}
          onCopyResult={(success) =>
            setExpanded((current) => (success ? current && "open" : "error"))
          }
        />
      </TableRow>
      {expanded && <ContactDetails id={detailsId} offer={offer} error={expanded === "error"} />}
    </>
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

export function offerSlots(count: number) {
  return Math.max(3, Math.min(6, count));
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
  const { item, offers, ascending, result } = list;
  const scroll = useRef<HTMLDivElement>(null);
  const crop = item.category === "crops";
  const loading = !result;
  return (
    <Table
      aria-label={item.name}
      aria-busy={loading}
      className={styles.table}
      containerProps={{
        ref: scroll,
        className: slots ? styles.scroll : styles.page,
        style: slots ? { height: `${2.5 + slots * 3.25}rem` } : undefined,
      }}
    >
      <colgroup>
        <col />
        <col />
        <col />
        <col />
      </colgroup>
      <TableHeader>
        <TableRow>
          <TableHead
            scope="col"
            aria-sort={crop ? (ascending ? "ascending" : "descending") : undefined}
          >
            {crop ? (
              <button
                type="button"
                className={sortTriggerClass}
                title={ascending ? m.descending() : m.ascending()}
                onClick={() => {
                  if (slots) scroll.current?.scrollTo({ top: 0 });
                  onSort();
                }}
              >
                <SortLabel direction={ascending ? "asc" : "desc"}>{m.market_buy()}</SortLabel>
              </button>
            ) : (
              m.shop_purchase_price()
            )}
          </TableHead>
          <TableHead scope="col">{m.market_nickname()}</TableHead>
          <TableHead colSpan={2} scope="colgroup" className={styles.compact}>
            {m.market_visit()}
          </TableHead>
          <TableHead scope="col" className={styles.full}>
            {m.market_visit_code()}
          </TableHead>
          <TableHead scope="col" className={styles.full}>
            UID
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody key={list.key}>
        {loading ? (
          Array.from({ length: slots ?? offerSlots(list.count) }, (_, i) => (
            <TableRow key={i} aria-hidden>
              {["60%", "75%", "65%", "85%"].map((width) => (
                <TableCell key={width}>
                  <Skeleton className="h-3" style={{ width }} />
                </TableCell>
              ))}
            </TableRow>
          ))
        ) : offers?.length ? (
          offers.map((offer) => (
            <OfferRow key={offer.uid} item={item} offer={offer} until={result.data!.contactUntil} />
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
