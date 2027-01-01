import { useMemo, useRef, useState } from "react";
import type { ShopBoard, ShopCategory } from "@loomix/schema/market";
import { ChevronRightIcon } from "lucide-react";
import { m } from "@/paraglide/messages.js";
import { fromMd, useMediaQuery } from "@/ui/hooks/use-media-query";
import { dailyCurrency, shopMarketCategory, type SelectedItem } from "./format";
import type { ShopRow } from "@/features/shops/data";
import { useMarketBoard } from "./data";
import { MarketEmpty } from "./display";
import { MarketHeading } from "./heading";
import { hasSharedShopTime } from "./time";
import { RefreshOffer } from "./refresh";
import { OfferDialog } from "./offers";

type Selection = SelectedItem & { category: ShopCategory };

export function useShopMarket(enabled: boolean) {
  const market = useMarketBoard("shop", enabled);
  const desktop = useMediaQuery(fromMd);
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
  const { data } = market;
  const stamp =
    data && hasSharedShopTime(data.furniture, data.clothing) ? data.furniture : undefined;
  return { ...market, items, item, select, desktop, stamp };
}

export type ShopMarket = NonNullable<ReturnType<typeof useShopMarket>>;

export function ShopMarketPanel({ market, codes }: { market: ShopMarket; codes: boolean }) {
  const { item, select, data, stamp, desktop, loading } = market;
  return (
    <>
      {!desktop && (stamp || loading) && (
        <div data-list-toolbar="" className="pb-1.5 md:hidden">
          <MarketHeading
            kind="shop"
            board={stamp}
            loading={loading}
            className="type-caption text-muted-foreground"
          >
            {m.market_shops()}
          </MarketHeading>
        </div>
      )}
      {!loading && !stamp && (
        <div data-list-toolbar="" className="flex flex-wrap items-center gap-x-5 gap-y-1">
          {data && (data.furniture.asOf || data.clothing.asOf) ? (
            <>
              <CategoryStamp label={m.nav_furniture()} board={data.furniture} />
              <CategoryStamp label={m.nav_clothing()} board={data.clothing} />
            </>
          ) : (
            <MarketEmpty
              loading={loading}
              reload={market.reload}
              unsupported={data?.furniture.status === "unsupported"}
            />
          )}
        </div>
      )}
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

function CategoryStamp({ label, board }: { label: string; board: ShopBoard }) {
  return (
    <MarketHeading kind="shop" board={board} className="type-caption text-muted-foreground">
      {board.asOf ? label : [label, m.market_down()].join(" · ")}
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
  const shareButton = useRef<HTMLButtonElement>(null);
  const category = shopMarketCategory(row);
  if (!category) return compact ? null : "—";
  const board = market.data?.[category];
  if (!board?.asOf)
    return compact ? null : (
      <span className="text-muted-foreground">
        {market.loading ? m.loading() : board?.status === "unsupported" ? "—" : m.market_down()}
      </span>
    );
  const item = market.items.get(row.id);
  const text = item ? m.market_shared_by({ count: item.publisherCount }) : m.market_no_shares();
  const muted = <span className="text-muted-foreground tabular-nums">{text}</span>;
  if (!board.contactUntil || !board.version) return muted;
  const selected = {
    id: row.id,
    name: row.name,
    image: row.image,
    category,
    currency: dailyCurrency(row.purchase),
  };
  if (item)
    return (
      <button
        ref={shareButton}
        type="button"
        className="arrow-link min-h-7 min-w-0 cursor-pointer justify-center text-center tabular-nums hover:text-link focus-visible:text-link pressed:text-link"
        aria-label={[row.name, m.market_shops(), text].join(" · ")}
        aria-haspopup="dialog"
        onClick={() => market.select(selected)}
      >
        <span className="min-w-0 text-balance wrap-anywhere whitespace-normal">{text}</span>
        <ChevronRightIcon aria-hidden />
      </button>
    );
  return (
    <div className="grid grid-cols-[minmax(0,auto)_auto] items-center justify-center gap-x-0.5 gap-y-1 md:gap-x-1.5">
      {muted}
      <RefreshOffer
        shareButton={shareButton}
        server={market.server}
        board={board}
        item={selected}
        mismatch={market.mismatch}
      />
    </div>
  );
}
