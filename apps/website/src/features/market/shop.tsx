import { useMemo, useState } from "react";
import { hasMarketData, type ShopCategory } from "@loomix/schema/market";
import { ChevronRightIcon } from "lucide-react";
import { m } from "@/paraglide/messages.js";
import { cn } from "@/ui/lib/utils";
import { Skeleton } from "@/ui/components/skeleton";
import { shopShareLabel, type SelectedItem } from "./format";
import { dailyCurrency } from "@loomix/schema/market/catalog";
import { shopMarketCategory } from "./selection";
import type { ShopRow } from "@/features/shops/data";
import { useMarketBoard } from "./data";
import { Button } from "@/ui/components/button";
import { MarketHeading } from "./heading";
import { hasSharedShopStatus } from "./time";
import { OfferDialog } from "./offers";

type Selection = SelectedItem & { category: ShopCategory };

export function useShopMarket(enabled: boolean) {
  const market = useMarketBoard("shop", enabled);

  const items = useMemo(
    () =>
      new Map(
        [market.data?.clothing, market.data?.furniture].flatMap((board) =>
          hasMarketData(board) ? board.items.map((item) => [item.itemId, item] as const) : [],
        ),
      ),
    [market.data],
  );
  const [item, select] = useState<Selection>();
  if (!enabled) return;
  const { data } = market;
  const stamp =
    data && hasSharedShopStatus(data.furniture, data.clothing) ? data.furniture : undefined;
  return { ...market, items, item, select, stamp };
}

export type ShopMarket = NonNullable<ReturnType<typeof useShopMarket>>;

export function ShopMarketHeading({ market }: { market: ShopMarket }) {
  return (
    <MarketHeading
      kind="shop"
      board={market.data?.furniture}
      clothing={market.stamp ? undefined : market.data?.clothing}
      loading={market.loading}
      className="justify-center"
    >
      {m.market_shops()}
      {!market.loading && !market.data && (
        <Button size="sm" onClick={market.reload}>
          {m.retry()}
        </Button>
      )}
    </MarketHeading>
  );
}

export function ShopMarketPanel({
  market,
  codes,
  hasRows,
}: {
  market: ShopMarket;
  codes: boolean;
  hasRows: boolean;
}) {
  const { item, select, data } = market;
  // 筛选后可能没有表格可放列名，此时仍需提供异常说明。
  return (
    <>
      <div
        data-list-toolbar=""
        className={cn("flex pb-1.5 type-caption text-muted-foreground", hasRows && "md:hidden")}
      >
        <ShopMarketHeading market={market} />
      </div>
      {item && (
        <OfferDialog
          {...market}
          item={item}
          initialCodes={codes}
          board={data?.[item.category]}
          close={() => select(undefined)}
        />
      )}
    </>
  );
}

export function ShopMarketCell({
  market,
  row,
  compact = false,
}: {
  market: ShopMarket;
  row: ShopRow;
  compact?: boolean;
}) {
  const category = shopMarketCategory(row);
  if (!category) return compact ? null : "—";
  const board = market.data?.[category];
  if (market.loading)
    return (
      <div className="flex min-h-7 items-center justify-center">
        <Skeleton className="h-3.5 w-16 max-w-full" />
      </div>
    );
  if (!hasMarketData(board)) return <span className="inline-flex min-h-7 items-center">—</span>;
  const item = market.items.get(row.id);
  const text = shopShareLabel(item?.publisherCount, board.checkedAt[row.id]);
  const selected = {
    id: row.id,
    name: row.name,
    image: row.image,
    category,
    currency: dailyCurrency(row.purchase),
  };
  return (
    <button
      type="button"
      className={cn(
        "arrow-link min-h-7 min-w-0 cursor-pointer justify-center text-center tabular-nums hover:text-link focus-visible:text-link pressed:text-link",
        !item && "text-muted-foreground",
      )}
      aria-label={[row.name, m.market_shops(), text].join(" · ")}
      aria-haspopup="dialog"
      onClick={() => market.select(selected)}
    >
      <span className="min-w-0 text-balance wrap-anywhere whitespace-normal">{text}</span>
      <ChevronRightIcon aria-hidden />
    </button>
  );
}
