import { useElementScrollRestoration } from "@tanstack/react-router";
import { useVirtualizer } from "@tanstack/react-virtual";
import type { ShopId } from "@loomix/schema/catalog";
import { categoryNames } from "@/features/omnidex/category";
import { formatPurchasePrice, purchasePriceTiers } from "@/features/omnidex/data/purchase-quotes";
import { priceEntryLocation } from "@/features/omnidex/entry-location";
import { InspoCardFace } from "@/features/omnidex/inspo-card-face";
import { CatalogNameCell } from "@/features/omnidex/table-columns";
import { CardFaceImage } from "@/features/resources/card-face-image";
import { ResourceImage } from "@/features/resources/resource-image";
import { TextCell } from "@/features/wiki-pages/list-page/table-columns";
import { useScrollGeometry } from "@/features/wiki-pages/list-page/use-scroll-geometry";
import { wikiScrollId } from "@/features/wiki-pages/wiki-scroll";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/ui/components/table";
import { cn } from "@/ui/lib/utils";
import type { ShopPrices, ShopRow } from "./data";
import { CurrencyIcon, MissingPrice, Money, RecycleValue } from "./price-values";
import type { ShopSearch, shopSortOptions } from "./query";
import { QuoteTooltip } from "./quote-tooltip";
import { PriceSortHeader, ToggleSortHeader, type SortChange } from "./sort-header";

type CategoryColumn = "catalog" | "wardrobe";
const wearerNames = { player: "玩家服饰", neighbor: "友邻服饰" } as const;
const nameWidths = {
  glennsGoods: 240,
  loomixMart: 216,
  neighborWardrobe: 184,
  galacticBazaar: 224,
  giftarium: 160,
} satisfies Record<ShopId, number>;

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
  const shopId = data.shop.id;
  const wardrobe = shopId === "neighborWardrobe";
  const glenns = shopId === "glennsGoods";
  const categoryColumn = glenns ? "catalog" : wardrobe ? "wardrobe" : undefined;
  let purchaseWidth = 96;
  for (const { purchase } of data.rows.values()) {
    const needsDetailedCell = purchase.some(
      ({ price, note }) => price.kind !== "fixed" || (!glenns && note !== undefined),
    );
    const width = needsDetailedCell ? 176 : glenns ? 16 + 64 * purchase.length : 96;
    purchaseWidth = Math.max(purchaseWidth, width);
  }
  const columns = [
    { id: "name", width: nameWidths[shopId] },
    ...(categoryColumn ? [{ id: "category", width: wardrobe ? 80 : 72 }] : []),
    ...(wardrobe ? [{ id: "wearer", width: 80 }] : []),
    ...(hasPurchase ? [{ id: "purchase", width: purchaseWidth }] : []),
    ...(hasRecycle
      ? [{ id: "recycle", width: data.recycleKinds.has("creatureStars") ? 176 : 96 }]
      : []),
  ];
  const minWidth = columns.reduce((total, column) => total + column.width, 0);
  const extraColumnWidth = `max(0px, (100cqw - ${minWidth}px) / ${columns.length})`;
  return (
    <div
      role="region"
      aria-label={`${data.shop.name}价格表`}
      tabIndex={0}
      className="@container w-full min-w-0 overflow-x-auto rounded-xl border focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none *:data-[slot=table-container]:overflow-visible"
    >
      <Table
        aria-label={`${data.shop.name}价格`}
        aria-rowcount={rows.length + 1}
        className="table-fixed"
        style={{ minWidth }}
      >
        <colgroup>
          {columns.map(({ id, width }) => (
            <col key={id} style={{ width: `calc(${width}px + ${extraColumnWidth})` }} />
          ))}
        </colgroup>
        <TableHeader>
          <TableRow aria-rowindex={1}>
            <ToggleSortHeader label="名称" sort="name" selection={search} onSort={onSort} />
            {categoryColumn && (
              <TableHead scope="col">
                {categoryColumn === "catalog" ? "分类" : "服饰类别"}
              </TableHead>
            )}
            {wardrobe && <TableHead scope="col">款式</TableHead>}
            {hasPurchase && (
              <PriceSortHeader
                label="购买报价"
                hint="按所选货币的最低固定报价排序"
                options={options.purchase}
                selection={search}
                onSort={onSort}
              />
            )}
            {hasRecycle && (
              <ToggleSortHeader
                label="回收价格"
                sort={options.recycle}
                selection={search}
                onSort={onSort}
              />
            )}
          </TableRow>
        </TableHeader>
        <ShopPriceRows
          rows={rows}
          categoryColumn={categoryColumn}
          columnCount={columns.length}
          hasPurchase={hasPurchase}
          hasRecycle={hasRecycle}
          glenns={glenns}
        />
      </Table>
    </div>
  );
}

function ShopPriceRows({
  rows,
  categoryColumn,
  columnCount,
  hasPurchase,
  hasRecycle,
  glenns,
}: {
  rows: ShopRow[];
  categoryColumn: CategoryColumn | undefined;
  columnCount: number;
  hasPurchase: boolean;
  hasRecycle: boolean;
  glenns: boolean;
}) {
  "use no memo";
  const { container, geometry } = useScrollGeometry<HTMLTableSectionElement>();
  const restore = useElementScrollRestoration({ id: wikiScrollId });
  const estimate = hasPurchase ? 72 : 52;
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
          <TableCell>
            <CatalogNameCell
              record={row}
              location={
                row.hasDetail
                  ? priceEntryLocation(row.id, row.purchase.length > 0)
                  : (row.card?.location ?? null)
              }
              thumbnail={row.card ? <ShopCardThumbnail card={row.card} /> : undefined}
            />
          </TableCell>
          {categoryColumn && (
            <TableCell>
              <TextCell
                value={
                  categoryColumn === "catalog"
                    ? categoryNames[row.category]
                    : row.clothing?.category
                }
              />
            </TableCell>
          )}
          {categoryColumn === "wardrobe" && (
            <TableCell>
              <TextCell value={row.clothing ? wearerNames[row.clothing.wearer] : null} />
            </TableCell>
          )}
          {hasPurchase && (
            <TableCell className="wrap-anywhere whitespace-normal">
              {row.purchase.length ? (
                <PurchaseQuotes quotes={row.purchase} glenns={glenns} />
              ) : (
                <MissingPrice />
              )}
            </TableCell>
          )}
          {hasRecycle && (
            <TableCell className="wrap-anywhere whitespace-normal">
              {row.recycle ? <RecycleValue {...row.recycle} /> : <MissingPrice />}
            </TableCell>
          )}
        </TableRow>
      ))}
      <PriceSpacer height={below} columns={columnCount} />
    </TableBody>
  );
}

function ShopCardThumbnail({ card }: { card: NonNullable<ShopRow["card"]> }) {
  return (
    <div className="grid size-10 grid-cols-1 grid-rows-1 place-items-center">
      {card.kind === "inspoCard" ? (
        <InspoCardFace {...card.face} productName={card.productName} className="h-full w-auto" />
      ) : card.background ? (
        <CardFaceImage
          background={card.background}
          image={card.image}
          className={cn(
            "h-full",
            card.kind === "appearanceUnlockCard" ? "aspect-212/252" : "aspect-212/254",
          )}
        />
      ) : (
        <ResourceImage image={card.image} name="" variant="thumbnail" className="size-full" />
      )}
    </div>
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

function PurchaseQuotes({ quotes, glenns }: { quotes: ShopRow["purchase"]; glenns: boolean }) {
  const singleLine = glenns && quotes.every(({ price }) => price.kind === "fixed");
  return (
    <ul
      className={
        singleLine ? "flex flex-nowrap items-center gap-x-3 whitespace-nowrap" : "grid gap-1"
      }
    >
      {quotes.map(({ id, price, note, currency, sourceLabels }) => {
        const lines = note ? [...sourceLabels, note] : sourceLabels;
        const tooltip =
          glenns && lines.length > 0
            ? { label: formatPurchasePrice(price, currency.name), lines }
            : undefined;
        const tiers =
          price.kind === "dailyPurchaseCount" ? (
            <span className="inline-flex flex-wrap items-center gap-x-1.5 tabular-nums">
              <span className="text-xs text-muted-foreground">当日</span>
              {purchasePriceTiers(price).map(({ label, amount }) => (
                <span key={label} className="whitespace-nowrap">
                  {label} <strong>{amount === 0 ? "免费" : amount}</strong>
                </span>
              ))}
            </span>
          ) : null;
        return (
          <li key={id} className={singleLine ? "shrink-0" : undefined}>
            {price.kind === "fixed" ? (
              <Money amount={price.amount} currency={currency} tooltip={tooltip} />
            ) : (
              <span className="inline-flex flex-wrap items-center gap-x-1.5">
                <CurrencyIcon currency={currency} />
                {tooltip ? <QuoteTooltip {...tooltip}>{tiers}</QuoteTooltip> : tiers}
              </span>
            )}
            {!glenns && note && (
              <span className="ml-1 text-xs text-muted-foreground">（{note}）</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
