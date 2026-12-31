import { useMemo, useState } from "react";
import type { ShopBoard, ShopCategory } from "@loomix/schema/market";
import { ChevronRightIcon } from "lucide-react";
import { m } from "@/paraglide/messages.js";
import { dailyCurrency, publisherHint, shopMarketCategory, type SelectedItem } from "./format";
import type { ShopRow } from "@/features/shops/data";
import { useMarketBoard, type MarketData } from "./data";
import { MarketStamp, MarketEmpty, MarketToolbar } from "./display";
import { RefreshOffer } from "./refresh";
import { OfferDialog } from "./offers";

type Selection = SelectedItem & { category: ShopCategory };

export function useShopMarket(enabled: boolean) {
  const market = useMarketBoard("shop", enabled);
  const items = useMemo(
    () =>
      new Map(
        market.data
          ? [...market.data.clothing.items, ...market.data.furniture.items].map((item) => [
              item.itemId,
              item,
            ])
          : [],
      ),
    [market.data],
  );
  const [item, select] = useState<Selection>();
  if (!enabled) return;
  return { ...market, items, item, select };
}

export type ShopMarket = NonNullable<ReturnType<typeof useShopMarket>>;

export function ShopMarketPanel({ market, codes }: { market: ShopMarket; codes: boolean }) {
  const { item, select, data } = market;
  return (
    <>
      <MarketToolbar>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
          {data && (data.furniture.asOf || data.clothing.asOf) ? (
            data.furniture.status === data.clothing.status &&
            data.furniture.asOf?.slice(0, 16) === data.clothing.asOf?.slice(0, 16) &&
            data.furniture.refreshEndAt === data.clothing.refreshEndAt ? (
              <MarketStamp board={data.furniture} demo={market.demo} />
            ) : (
              <>
                <CategoryStamp label={m.nav_furniture()} board={data.furniture} market={market} />
                <CategoryStamp label={m.nav_clothing()} board={data.clothing} market={market} />
              </>
            )
          ) : (
            <MarketEmpty
              loading={market.loading}
              reload={market.reload}
              unsupported={data?.furniture.status === "unsupported"}
            />
          )}
        </div>
      </MarketToolbar>
      {item && data && (
        <OfferDialog
          {...market}
          item={item}
          initialCodes={codes}
          board={data[item.category]}
          close={() => select(undefined)}
        />
      )}
    </>
  );
}

function CategoryStamp({
  label,
  board,
  market,
}: {
  label: string;
  board: ShopBoard;
  market: MarketData<"shop">;
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-1.5 type-caption text-muted-foreground">
      <span>{label}</span>
      {board.asOf ? <MarketStamp board={board} demo={market.demo} /> : m.market_down()}
    </div>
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
  if (!board?.asOf)
    return compact ? null : (
      <span className="type-caption text-muted-foreground">
        {market.loading ? m.loading() : board?.status === "unsupported" ? "—" : m.market_down()}
      </span>
    );
  const item = market.items.get(row.id);
  const selected = {
    id: row.id,
    name: row.name,
    image: row.image,
    category,
    currency: dailyCurrency(row.purchase),
  };
  const text = publisherHint(item);
  if (!board.contactUntil) return <div className="type-caption text-muted-foreground">{text}</div>;
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-0.5 gap-y-1 md:gap-x-1.5">
      {item ? (
        <button
          type="button"
          className="inline-flex max-w-[calc(100%-2.25rem)] min-w-0 cursor-pointer items-center inline-link rounded-sm text-center type-caption focus-visible:control-focus"
          aria-label={[row.name, m.market_shops(), text].join(" · ")}
          onClick={() => market.select(selected)}
        >
          <span className="grid min-w-0 text-balance wrap-anywhere whitespace-normal">
            <strong>{m.market_players({ count: item.publisherCount })}</strong>
            {item.withCodeCount !== null && (
              <span className="text-muted-foreground">
                {item.withCodeCount
                  ? m.market_codes({ count: item.withCodeCount })
                  : m.market_no_code()}
              </span>
            )}
          </span>
          {!compact && <ChevronRightIcon aria-hidden className="size-3.5 shrink-0" />}
        </button>
      ) : (
        <span className="type-caption text-muted-foreground">{text}</span>
      )}
      <RefreshOffer
        server={market.server}
        board={board}
        item={selected}
        mismatch={market.mismatch}
      />
    </div>
  );
}
