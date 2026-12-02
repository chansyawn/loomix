import { Link } from "@tanstack/react-router";
import { useVirtualizer } from "@tanstack/react-virtual";
import { ArrowDownIcon, ArrowUpIcon } from "lucide-react";
import { useRef, useState } from "react";
import { createNameMatcher } from "@/infrastructure/name-search";
import { Button } from "@/ui/components/button";
import { SearchInput } from "@/ui/components/search-input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/ui/components/table";
import { ResourceImage } from "@/ui/resource-image";
import { TitleHint } from "../detail-page/detail-fields";
import { useOmnidexOrigin } from "../omnidex/navigation";
import { formatCurrencyAmount, type utilityPaymentUses } from "./utility-uses";

type PaymentUses = NonNullable<ReturnType<typeof utilityPaymentUses>>;
type PaymentRow = PaymentUses["rows"][number];
const itemNameOrder = new Intl.Collator("zh-CN");
const estimatedRowHeight = 52;

export function UtilityPaymentTable({ uses }: { uses: PaymentUses }) {
  const [query, setQuery] = useState("");
  const [ascending, setAscending] = useState(true);
  const viewport = useRef<HTMLDivElement>(null);
  const showSupplemental = uses.rows.some(({ supplemental }) => supplemental.length > 0);
  const matches = createNameMatcher(query);
  const rows = uses.rows
    .filter(({ name }) => matches(name))
    .sort(
      (left, right) =>
        (ascending ? left.amount - right.amount : right.amount - left.amount) ||
        itemNameOrder.compare(left.name, right.name) ||
        left.id - right.id,
    );
  const Arrow = ascending ? ArrowUpIcon : ArrowDownIcon;
  const resetScroll = () => viewport.current?.scrollTo({ top: 0 });

  return (
    <div className="grid min-w-0 gap-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div>
          <div className="font-medium">{uses.shops.map(({ name }) => name).join("、")}</div>
          {uses.rows.length > 0 && (
            <p aria-live="polite" className="text-xs text-muted-foreground">
              {rows.length === uses.rows.length
                ? `${rows.length} 件物品`
                : `${rows.length} / ${uses.rows.length} 件物品`}
            </p>
          )}
        </div>
        {uses.rows.length > 0 && (
          <SearchInput
            className="w-full max-w-48"
            ariaLabel="搜索报价物品"
            placeholder="搜索物品"
            value={query}
            onValueChange={(value) => {
              resetScroll();
              setQuery(value);
            }}
          />
        )}
      </div>
      {uses.shops.map(({ id, name, paymentNote }) =>
        paymentNote ? (
          <p key={id} className="text-muted-foreground">
            {uses.shops.length > 1 ? `${name} · ` : ""}
            {paymentNote}
          </p>
        ) : null,
      )}
      {uses.rows.length ? (
        <div
          ref={viewport}
          role="region"
          aria-label="商店支付报价"
          tabIndex={0}
          className="@container/quotes max-h-[min(36rem,75dvh)] overflow-auto rounded-lg border focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none *:data-[slot=table-container]:overflow-visible"
        >
          <Table aria-label="物品报价" aria-rowcount={rows.length + 1} className="table-fixed">
            <colgroup>
              <col className={showSupplemental ? "w-[39%] @md/quotes:w-[44%]" : "w-2/3"} />
              <col className={showSupplemental ? "w-[28%] @md/quotes:w-[23%]" : undefined} />
              {showSupplemental && <col />}
            </colgroup>
            <TableHeader className="sticky top-0 z-1">
              <TableRow aria-rowindex={1}>
                <TableHead scope="col">物品</TableHead>
                <TableHead
                  scope="col"
                  aria-sort={ascending ? "ascending" : "descending"}
                  className="text-right"
                >
                  <div className="flex flex-wrap items-center justify-end">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-auto min-h-9 max-w-full"
                      onClick={() => {
                        resetScroll();
                        setAscending(!ascending);
                      }}
                    >
                      <span className="leading-tight whitespace-normal">主报价</span>
                      <Arrow data-icon="inline-end" aria-hidden="true" />
                    </Button>
                    <TitleHint
                      title="主报价"
                      hint="按此列排序。有常规价时取最低常规价，否则取已知最低价。"
                    />
                  </div>
                </TableHead>
                {showSupplemental && (
                  <TableHead scope="col" className="whitespace-normal">
                    <div className="flex flex-wrap items-center gap-x-1">
                      <span>补充报价</span>
                      <TitleHint title="补充报价" hint="展示阶梯价、限时价和其他固定报价。" />
                    </div>
                  </TableHead>
                )}
              </TableRow>
            </TableHeader>
            <PaymentRows rows={rows} viewport={viewport} showSupplemental={showSupplemental} />
          </Table>
        </div>
      ) : (
        <p className="rounded-lg border px-3 py-4 text-muted-foreground">暂无正式物品报价</p>
      )}
    </div>
  );
}

function PaymentRows({
  rows,
  viewport,
  showSupplemental,
}: {
  rows: PaymentRow[];
  viewport: React.RefObject<HTMLDivElement | null>;
  showSupplemental: boolean;
}) {
  "use no memo";
  const origin = useOmnidexOrigin();
  const columns = showSupplemental ? 3 : 2;
  const virtual = rows.length > 50;
  const virtualizer = useVirtualizer<HTMLDivElement, HTMLTableRowElement>({
    count: rows.length,
    getScrollElement: () => viewport.current,
    getItemKey: (index) => rows[index]!.id,
    estimateSize: () => estimatedRowHeight,
    overscan: 6,
    enabled: virtual,
  });
  const items = virtualizer.getVirtualItems();
  const visibleRows = items.length
    ? items.map(({ index }) => ({ row: rows[index]!, index }))
    : rows.slice(0, virtual ? 12 : rows.length).map((row, index) => ({ row, index }));
  const top = items[0]?.start ?? 0;
  const bottom = items.length
    ? virtualizer.getTotalSize() - items.at(-1)!.end
    : (rows.length - visibleRows.length) * estimatedRowHeight;

  return (
    <TableBody>
      {!rows.length && (
        <TableRow>
          <TableCell colSpan={columns}>
            <p className="my-2 text-center text-muted-foreground">没有匹配的物品</p>
          </TableCell>
        </TableRow>
      )}
      {top > 0 && <PaymentSpacer height={top} columns={columns} />}
      {visibleRows.map(({ row, index }) => (
        <TableRow
          key={row.id}
          data-index={index}
          aria-rowindex={index + 2}
          ref={virtual ? virtualizer.measureElement : undefined}
        >
          <TableCell>
            <PaymentItem row={row} origin={origin} />
          </TableCell>
          <TableCell className="text-right">
            <span className="font-semibold tabular-nums">{formatCurrencyAmount(row.amount)}</span>
            {row.fromMinimum && <span className="ml-1 text-xs text-muted-foreground">起</span>}
          </TableCell>
          {showSupplemental && (
            <TableCell className="whitespace-normal">
              {row.supplemental.length ? (
                <ul className="grid gap-1">
                  {row.supplemental.map(({ key, label, amount }) => (
                    <li
                      key={key}
                      className="flex flex-col gap-x-2 @md/quotes:flex-row @md/quotes:flex-wrap @md/quotes:items-baseline @md/quotes:justify-between"
                    >
                      <span className="text-xs text-muted-foreground">{label}</span>
                      <span className="tabular-nums">{formatCurrencyAmount(amount)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <span className="text-muted-foreground">—</span>
              )}
            </TableCell>
          )}
        </TableRow>
      ))}
      {bottom > 0 && <PaymentSpacer height={bottom} columns={columns} />}
    </TableBody>
  );
}

function PaymentItem({
  row,
  origin,
}: {
  row: PaymentRow;
  origin: ReturnType<typeof useOmnidexOrigin>;
}) {
  const layout = "flex items-center gap-1.5 @md/quotes:gap-2";
  const content = (
    <>
      <ResourceImage
        name=""
        image={row.image}
        inset="sm"
        fallback="icon"
        className="size-7 shrink-0 rounded-md @md/quotes:size-9"
      />
      <span className="min-w-0">
        <span className="block truncate font-medium group-hover:underline group-focus-visible:underline">
          {row.name}
        </span>
        <span className="block text-xs text-muted-foreground">{row.category}</span>
      </span>
    </>
  );
  return row.destination ? (
    <Link
      {...row.destination}
      state={{ omnidexOrigin: origin }}
      title={row.name}
      aria-label={row.name}
      className={`${layout} group rounded-sm underline-offset-4 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none`}
    >
      {content}
    </Link>
  ) : (
    <span className={layout} title={row.name}>
      {content}
    </span>
  );
}

function PaymentSpacer({ height, columns }: { height: number; columns: number }) {
  return (
    <tr aria-hidden="true">
      <td colSpan={columns} className="border-0 p-0" style={{ height }} />
    </tr>
  );
}
