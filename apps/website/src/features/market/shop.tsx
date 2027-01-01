import { useMemo, useState } from "react";
import { hasMarketData, type ShopBoard, type ShopCategory } from "@loomix/schema/market";
import { ChevronRightIcon } from "lucide-react";
import { m } from "@/paraglide/messages.js";
import { cn } from "@/ui/lib/utils";
import { fromMd, useMediaQuery } from "@/ui/hooks/use-media-query";
import { dailyCurrency, shopMarketCategory, type SelectedItem } from "./format";
import type { ShopRow } from "@/features/shops/data";
import { useMarketBoard } from "./data";
import { MarketEmpty } from "./display";
import { MarketHeading } from "./heading";
import { hasSharedShopStatus } from "./time";
import { OfferDialog } from "./offers";

type Selection = SelectedItem & { category: ShopCategory };

export function useShopMarket(enabled: boolean) {
  const market = useMarketBoard("shop", enabled);
  const desktop = useMediaQuery(fromMd);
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
  return { ...market, items, item, select, desktop, stamp };
}

export type ShopMarket = NonNullable<ReturnType<typeof useShopMarket>>;

export function ShopMarketHeading({ market }: { market: ShopMarket }) {
  return (
    <MarketHeading
      kind="shop"
      board={market.stamp}
      loading={market.loading}
      className="justify-center"
    >
      {m.market_shops()}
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
  const { item, select, data, stamp, desktop, loading } = market;
  // 筛选后可能没有表格可放列名，此时仍需提供异常说明。
  const noHeader = !hasRows && stamp && !hasMarketData(stamp);
  return (
    <>
      {(!desktop || noHeader) && (stamp || loading) && (
        <div
          data-list-toolbar=""
          className={cn("flex pb-1.5 type-caption text-muted-foreground", !noHeader && "md:hidden")}
        >
          <ShopMarketHeading market={market} />
        </div>
      )}
      {!loading && !stamp && (
        <div data-list-toolbar="" className="flex flex-wrap items-center gap-x-5 gap-y-1">
          {data ? (
            <>
              <CategoryStamp label={m.nav_furniture()} board={data.furniture} />
              <CategoryStamp label={m.nav_clothing()} board={data.clothing} />
            </>
          ) : (
            <MarketEmpty reload={market.reload} />
          )}
        </div>
      )}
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

function CategoryStamp({ label, board }: { label: string; board: ShopBoard }) {
  return (
    <MarketHeading kind="shop" board={board} className="type-caption text-muted-foreground">
      {label}
    </MarketHeading>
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
  if (!hasMarketData(board)) return compact ? null : "—";
  const item = market.items.get(row.id);
  const text = item ? m.market_shared_by({ count: item.publisherCount }) : m.market_no_shares();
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
