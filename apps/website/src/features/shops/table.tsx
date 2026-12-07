import { useElementScrollRestoration } from "@tanstack/react-router";
import { useVirtualizer } from "@tanstack/react-virtual";
import { categoryNames } from "@/features/omnidex/category";
import { purchasePriceTiers } from "@/features/omnidex/data/purchase-quotes";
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
import { PriceSortHeader, ToggleSortHeader, type SortChange } from "./sort-header";

type CategoryColumn = "catalog" | "wardrobe";
const wearerNames = { player: "玩家服饰", neighbor: "友邻服饰" } as const;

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
  const shopId = data.shop.id;
  const wardrobe = shopId === "neighborWardrobe";
  const categoryColumn = shopId === "glennsGoods" ? "catalog" : wardrobe ? "wardrobe" : undefined;
  return (
    <div className="overflow-hidden rounded-xl border">
      <Table
        aria-label={`${data.shop.name}价格`}
        aria-rowcount={rows.length + 1}
        className={cn(
          "table-fixed",
          both && categoryColumn && (wardrobe ? "min-w-108" : "min-w-88"),
        )}
      >
        <colgroup>
          <col className={cn("sm:w-[34%]", wardrobe ? "w-[32%]" : both ? "w-[36%]" : "w-[40%]")} />
          {categoryColumn === "catalog" && <col className="w-18 sm:w-24" />}
          {wardrobe && (
            <>
              <col className="w-18 sm:w-28" />
              <col className="w-18 sm:w-28" />
            </>
          )}
          {hasPurchase && <col />}
          {hasRecycle && (
            <col
              className={both && !wardrobe ? (categoryColumn ? "w-[28%]" : "w-[32%]") : undefined}
            />
          )}
        </colgroup>
        <TableHeader>
          <TableRow aria-rowindex={1}>
            <ToggleSortHeader label="名称" sort="name" selection={search} onSort={onSort} />
            {categoryColumn && (
              <TableHead scope="col">
                <span className="text-xs sm:text-sm">
                  {categoryColumn === "catalog" ? "分类" : "服饰类别"}
                </span>
              </TableHead>
            )}
            {wardrobe && (
              <TableHead scope="col">
                <span className="text-xs sm:text-sm">款式</span>
              </TableHead>
            )}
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
          hasPurchase={hasPurchase}
          hasRecycle={hasRecycle}
        />
      </Table>
    </div>
  );
}

function ShopPriceRows({
  rows,
  categoryColumn,
  hasPurchase,
  hasRecycle,
}: {
  rows: ShopRow[];
  categoryColumn: CategoryColumn | undefined;
  hasPurchase: boolean;
  hasRecycle: boolean;
}) {
  "use no memo";
  const { container, geometry } = useScrollGeometry<HTMLTableSectionElement>();
  const restore = useElementScrollRestoration({ id: wikiScrollId });
  const estimate = hasPurchase ? 72 : 52;
  const wardrobe = categoryColumn === "wardrobe";
  const itemColumns = wardrobe ? 3 : categoryColumn ? 2 : 1;
  const columns = itemColumns + Number(hasPurchase) + Number(hasRecycle);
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
              location={
                row.hasDetail
                  ? priceEntryLocation(row.id, row.purchase.length > 0)
                  : (row.card?.location ?? null)
              }
              nameClassName="max-sm:wrap-anywhere max-sm:whitespace-normal"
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
          {wardrobe && (
            <TableCell>
              <TextCell value={row.clothing ? wearerNames[row.clothing.wearer] : null} />
            </TableCell>
          )}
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

function PurchaseQuotes({ quotes }: { quotes: ShopRow["purchase"] }) {
  return (
    <ul className="grid gap-1">
      {quotes.map(({ id, price, note, currency }) => (
        <li key={id}>
          {price.kind === "fixed" ? (
            <Money amount={price.amount} currency={currency} />
          ) : (
            <span className="inline-flex flex-wrap items-center gap-x-1.5 tabular-nums">
              <CurrencyIcon currency={currency} />
              <span className="text-xs text-muted-foreground">当日</span>
              {purchasePriceTiers(price).map(({ label, amount }) => (
                <span key={label} className="whitespace-nowrap">
                  {label} <strong>{amount === 0 ? "免费" : amount}</strong>
                </span>
              ))}
            </span>
          )}
          {note && <span className="ml-1 text-xs text-muted-foreground">（{note}）</span>}
        </li>
      ))}
    </ul>
  );
}
