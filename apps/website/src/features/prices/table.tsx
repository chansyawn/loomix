import { Link, useElementScrollRestoration } from "@tanstack/react-router";
import { useVirtualizer } from "@tanstack/react-virtual";
import { ArrowUpRightIcon } from "lucide-react";
import { purchasePriceTiers } from "@/features/omnidex/data/purchase-quotes";
import { priceEntryLocation, type OmnidexOrigin } from "@/features/omnidex/entry-location";
import { useOmnidexOrigin } from "@/features/omnidex/navigation";
import { ResourceImage } from "@/features/resources/resource-image";
import { useScrollGeometry } from "@/features/wiki-pages/list-page/use-scroll-geometry";
import { wikiScrollId } from "@/features/wiki-pages/wiki-scroll";
import { Table, TableBody, TableCell, TableHeader, TableRow } from "@/ui/components/table";
import type { PriceData, PriceRow, PurchaseRow, RecycleCurrencies } from "./data";
import { GelianPrice, MissingPrice, Money } from "./price-values";
import { gelianSorts, purchaseSortKey, type PriceSearch, type PriceView } from "./query";
import { PickSortHeader, ToggleSortHeader, type SortChange } from "./sort-header";

export function PriceTable({
  data,
  rows,
  search,
  onSort,
}: {
  data: PriceData;
  rows: PriceRow[];
  search: PriceSearch;
  onSort: SortChange;
}) {
  const buying = search.view === "buy";
  const purchaseOptions = Array.from(data.fixedCurrencies, ([id, currency]) => ({
    sort: purchaseSortKey(id),
    label: currency.name,
  }));

  return (
    <div className="overflow-hidden rounded-xl border">
      <Table
        aria-label={buying ? "物品购买报价" : "物品回收价格"}
        aria-rowcount={rows.length + 1}
        className="table-fixed"
      >
        <colgroup>
          <col className={buying ? "w-[38%] sm:w-[34%]" : "w-[37%]"} />
          <col />
          {!buying && <col className="w-[29%] sm:w-[24%]" />}
        </colgroup>
        <TableHeader>
          <TableRow aria-rowindex={1}>
            <ToggleSortHeader label="物品" sort="name" selection={search} onSort={onSort} />
            {buying ? (
              <PickSortHeader
                key="buy"
                label="购买报价"
                hint="按所选货币的最低固定报价排序"
                options={purchaseOptions}
                selection={search}
                onSort={onSort}
              />
            ) : (
              <>
                <PickSortHeader
                  key="recycle"
                  label="格连商店"
                  hint="选择计价方式和排序方向"
                  options={gelianSorts}
                  selection={search}
                  onSort={onSort}
                />
                <ToggleSortHeader
                  label="友邻衣橱"
                  sort="wardrobe"
                  selection={search}
                  onSort={onSort}
                />
              </>
            )}
          </TableRow>
        </TableHeader>
        <PriceRows
          key={search.view}
          view={search.view}
          rows={rows}
          currencies={data.recycleCurrencies}
        />
      </Table>
    </div>
  );
}

function PriceRows({
  view,
  rows,
  currencies,
}: {
  view: PriceView;
  rows: PriceRow[];
  currencies: RecycleCurrencies;
}) {
  "use no memo";
  const origin = useOmnidexOrigin();
  const { container, geometry } = useScrollGeometry<HTMLTableSectionElement>();
  const restore = useElementScrollRestoration({ id: wikiScrollId });
  const estimate = view === "buy" ? 72 : 52;
  const columnCount = view === "buy" ? 2 : 3;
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
      <PriceSpacer height={above} columns={columnCount} />
      {visible.map(({ row, index }) => (
        <TableRow
          key={row.id}
          data-index={index}
          aria-rowindex={index + 2}
          ref={items.length ? virtual.measureElement : undefined}
        >
          <TableCell className="wrap-anywhere whitespace-normal">
            <ItemIdentity row={row} view={view} origin={origin} />
          </TableCell>
          {"shops" in row ? (
            <TableCell className="wrap-anywhere whitespace-normal">
              <ShopQuotes shops={row.shops} />
            </TableCell>
          ) : (
            <>
              <TableCell className="whitespace-normal">
                {row.recycle.gelian ? (
                  <GelianPrice price={row.recycle.gelian} currency={currencies.gelian} />
                ) : (
                  <MissingPrice />
                )}
              </TableCell>
              <TableCell className="wrap-anywhere whitespace-normal">
                {row.recycle.neighborWardrobe === undefined ? (
                  <MissingPrice />
                ) : (
                  <Money amount={row.recycle.neighborWardrobe} currency={currencies.wardrobe} />
                )}
              </TableCell>
            </>
          )}
        </TableRow>
      ))}
      <PriceSpacer height={below} columns={columnCount} />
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

function ItemIdentity({
  row,
  view,
  origin,
}: {
  row: PriceRow;
  view: PriceView;
  origin?: OmnidexOrigin;
}) {
  return (
    <div className="flex items-center gap-1.5 sm:gap-2">
      <ResourceImage
        image={row.image}
        name=""
        variant="thumbnail"
        className="size-7 shrink-0 rounded-md bg-muted sm:size-9"
      />
      <div className="min-w-0">
        {row.hasDetail ? (
          <Link
            {...priceEntryLocation(row.id, view)}
            state={{ omnidexOrigin: origin }}
            className="text-xs font-semibold underline-offset-3 hover:underline sm:text-sm"
          >
            {row.name}
            <ArrowUpRightIcon
              aria-hidden="true"
              className="ml-0.5 inline size-3 text-muted-foreground"
            />
          </Link>
        ) : (
          <span className="text-xs font-semibold sm:text-sm">{row.name}</span>
        )}
        {row.category && (
          <span className="block text-[0.67rem] text-muted-foreground">{row.category}</span>
        )}
      </div>
    </div>
  );
}

function ShopQuotes({ shops }: { shops: PurchaseRow["shops"] }) {
  return (
    <ul className="grid gap-1.5">
      {shops.map(({ shop, quotes }) => (
        <li
          key={shop.id}
          className="grid items-baseline gap-x-2 gap-y-0.5 sm:grid-cols-[minmax(5rem,1fr)_minmax(0,3fr)]"
        >
          <span className="font-medium text-muted-foreground">{shop.name}</span>
          <div className="grid gap-1">
            {quotes.map(({ id, price, note, currency }) => (
              <div key={id}>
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
              </div>
            ))}
            {shop.paymentNote && (
              <p className="text-xs text-muted-foreground">{shop.paymentNote}</p>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}
