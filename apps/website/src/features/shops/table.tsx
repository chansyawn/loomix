import { useElementScrollRestoration } from "@tanstack/react-router";
import { useVirtualizer } from "@tanstack/react-virtual";
import { purchasePriceTiers } from "@/features/omnidex/data/purchase-quotes";
import { priceEntryLocation } from "@/features/omnidex/entry-location";
import { CatalogNameCell } from "@/features/omnidex/table-columns";
import { useScrollGeometry } from "@/features/wiki-pages/list-page/use-scroll-geometry";
import { wikiScrollId } from "@/features/wiki-pages/wiki-scroll";
import { Table, TableBody, TableCell, TableHeader, TableRow } from "@/ui/components/table";
import type { ShopPrices, ShopRow } from "./data";
import { MissingPrice, Money, RecycleValue } from "./price-values";
import type { ShopSearch, shopSortOptions } from "./query";
import { PickSortHeader, ToggleSortHeader, type SortChange } from "./sort-header";

export function ShopPriceTable({
  data,
  rows,
  options,
  search,
  onSort,
}: {
  data: ShopPrices;
  rows: ShopRow[];
  options: ReturnType<typeof shopSortOptions>;
  search: ShopSearch;
  onSort: SortChange;
}) {
  const { hasPurchase, hasRecycle } = data;
  const both = hasPurchase && hasRecycle;
  return (
    <div className="overflow-hidden rounded-xl border">
      <Table
        aria-label={`${data.shop.name}价格`}
        aria-rowcount={rows.length + 1}
        className="table-fixed"
      >
        <colgroup>
          <col className={both ? "w-[36%] sm:w-[34%]" : "w-[40%] sm:w-[34%]"} />
          {hasPurchase && <col />}
          {hasRecycle && <col className={both ? "w-[32%]" : undefined} />}
        </colgroup>
        <TableHeader>
          <TableRow aria-rowindex={1}>
            <ToggleSortHeader label="名称" sort="name" selection={search} onSort={onSort} />
            {hasPurchase && (
              <PickSortHeader
                label="购买报价"
                hint="按所选货币的最低固定报价排序"
                options={options.purchase}
                selection={search}
                onSort={onSort}
              />
            )}
            {hasRecycle &&
              (options.recycle.length === 1 ? (
                <ToggleSortHeader
                  label="回收价格"
                  sort={options.recycle[0]!.sort}
                  selection={search}
                  onSort={onSort}
                />
              ) : (
                <PickSortHeader
                  label="回收价格"
                  hint="选择计价方式和排序方向"
                  options={options.recycle}
                  selection={search}
                  onSort={onSort}
                />
              ))}
          </TableRow>
        </TableHeader>
        <ShopPriceRows rows={rows} hasPurchase={hasPurchase} hasRecycle={hasRecycle} />
      </Table>
    </div>
  );
}

function ShopPriceRows({
  rows,
  hasPurchase,
  hasRecycle,
}: {
  rows: ShopRow[];
  hasPurchase: boolean;
  hasRecycle: boolean;
}) {
  "use no memo";
  const { container, geometry } = useScrollGeometry<HTMLTableSectionElement>();
  const restore = useElementScrollRestoration({ id: wikiScrollId });
  const estimate = hasPurchase ? 72 : 52;
  const columns = 1 + Number(hasPurchase) + Number(hasRecycle);
  const virtual = useVirtualizer<HTMLDivElement, HTMLTableRowElement>({
    count: rows.length,
    getScrollElement: () => geometry?.scrollElement ?? null,
    getItemKey: (index) => rows[index]!.id,
    estimateSize: () => estimate,
    scrollMargin: geometry?.scrollMargin ?? 0,
    initialOffset: restore?.scrollY ?? 0,
    enabled: rows.length > 50 && geometry !== null,
    useAnimationFrameWithResizeObserver: true,
    overscan: 8,
  });
  const items = virtual.getVirtualItems();
  const visible = items.length
    ? items.map(({ index }) => ({ row: rows[index]!, index }))
    : rows.slice(0, rows.length > 50 ? 24 : rows.length).map((row, index) => ({ row, index }));
  const above = items.length ? items[0]!.start - (geometry?.scrollMargin ?? 0) : 0;
  const below = items.length
    ? virtual.getTotalSize() - (items.at(-1)!.end - (geometry?.scrollMargin ?? 0))
    : rows.length > 50
      ? (rows.length - visible.length) * estimate
      : 0;

  return (
    <TableBody ref={container}>
      <PriceSpacer height={above} columns={columns} />
      {visible.map(({ row, index }) => (
        <TableRow
          key={row.id}
          data-index={index}
          aria-rowindex={index + 2}
          ref={items.length ? virtual.measureElement : undefined}
        >
          <TableCell>
            <CatalogNameCell
              record={row}
              location={row.hasDetail ? priceEntryLocation(row.id, row.purchase.length > 0) : null}
              nameClassName="max-sm:wrap-anywhere max-sm:whitespace-normal"
            />
          </TableCell>
          {hasPurchase && (
            <TableCell className="wrap-anywhere whitespace-normal">
              {row.purchase.length ? <PurchaseQuotes quotes={row.purchase} /> : <MissingPrice />}
            </TableCell>
          )}
          {hasRecycle && (
            <TableCell className="wrap-anywhere whitespace-normal">
              {row.recycle ? <RecycleValue {...row.recycle} /> : <MissingPrice />}
            </TableCell>
          )}
        </TableRow>
      ))}
      <PriceSpacer height={below} columns={columns} />
    </TableBody>
  );
}

function PriceSpacer({ height, columns }: { height: number; columns: number }) {
  if (height <= 0) return null;
  return (
    <tr aria-hidden="true">
      <td colSpan={columns} style={{ height }} className="p-0" />
    </tr>
  );
}

function PurchaseQuotes({ quotes }: { quotes: ShopRow["purchase"] }) {
  return (
    <ul className="grid gap-1">
      {quotes.map(({ id, price, note, currency }) => (
        <li key={id}>
          {price.kind === "fixed" ? (
            <Money amount={price.amount} currency={currency} />
          ) : (
            <span className="inline-flex flex-wrap items-baseline gap-x-1.5 tabular-nums">
              <span className="text-xs text-muted-foreground">当日</span>
              {purchasePriceTiers(price).map(({ label, amount }) => (
                <span key={label} className="whitespace-nowrap">
                  {label} <strong>{amount === 0 ? "免费" : amount}</strong>
                </span>
              ))}
              <span className="text-xs text-muted-foreground">{currency.name}</span>
            </span>
          )}
          {note && <span className="ml-1 text-xs text-muted-foreground">（{note}）</span>}
        </li>
      ))}
    </ul>
  );
}
