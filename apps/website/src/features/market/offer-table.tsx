import type { MarketOffer } from "@loomix/schema/market";
import { m } from "@/paraglide/messages.js";
import { numbers } from "@/features/localization/number";
import { Button } from "@/ui/components/button";
import { Table, TableBody, TableCell, TableRow } from "@/ui/components/table";
import { VirtualTableBody } from "@/features/wiki-pages/list-page/virtual-table-body";
import { Money } from "@/features/shops/price-values";
import type { OfferList } from "./use-offers";
import type { SelectedItem } from "./format";
import { ContactCells } from "./contact";
import { CropPrice } from "./prices";
import { maxSkeletonRows, OfferSkeletonRows, OfferColumns } from "./offer-layout";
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
}: {
  item: SelectedItem;
  offer: MarketOffer;
  until: string;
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
    </>
  );
}

function OfferStatus({ list, showAll }: { list: OfferList; showAll: () => void }) {
  const { result, codes, hasOffers, unavailable } = list;
  const filtered = codes && hasOffers;
  const crop = list.item.category === "crops";
  const noCode = crop ? m.market_no_code_offer : m.market_no_code_shares;
  const error = crop ? m.market_offers_error : m.market_shares_error;
  const failure = result?.status;
  const empty = crop
    ? m.market_no_offer()
    : unavailable
      ? m.market_query_unavailable()
      : m.market_no_shares();
  return (
    <div
      role="status"
      className="flex min-h-24 flex-wrap items-center justify-center gap-2 type-body text-muted-foreground"
    >
      {!hasOffers || result?.data ? (
        <>
          <span>{filtered ? noCode() : empty}</span>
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
          {result && failure && (failure >= 500 || failure === 429) && (
            <Button size="sm" onClick={result.retry} disabled={result.limited}>
              {m.retry()}
            </Button>
          )}
        </>
      )}
    </div>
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
  const skeletonRows = inDialog
    ? maxSkeletonRows
    : Math.max(3, Math.min(maxSkeletonRows, list.count ?? 0));

  return (
    <Table
      aria-label={item.name}
      aria-rowcount={offers?.length ? offers.length + 1 : undefined}
      aria-busy={loading || list.checking || list.result?.updating}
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
          renderCells={(offer) => <OfferCells item={item} offer={offer} until={until} />}
        />
      ) : (
        <TableBody>
          {loading ? (
            <OfferSkeletonRows count={skeletonRows} />
          ) : (
            <TableRow>
              <TableCell colSpan={3}>
                <OfferStatus list={list} showAll={showAll} />
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      )}
    </Table>
  );
}
