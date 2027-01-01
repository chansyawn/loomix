import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronRightIcon } from "lucide-react";
import { useGameServer } from "@/features/game-server/use-game-server";
import { m } from "@/paraglide/messages.js";
import { cn } from "@/ui/lib/utils";
import type { SelectedItem } from "./format";
import { useMarketBoard } from "./data";
import { RefreshOffer } from "./refresh";
import { MarketClock } from "./heading";
import { OfferDialog } from "./offers";
import { CropPrice } from "./prices";

type Props = { item: SelectedItem };

export function InlineMarket({ item, children }: Props & { children: ReactNode }) {
  const server = useGameServer();
  // 虚线放在两组之间的间距里，市集换行时自然裁掉行首虚线，留出 4px 焦点环。
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-5 gap-y-1 overflow-clip [overflow-clip-margin:4px]">
      {children}
      <MarketLine key={server + item.id} item={item} />
    </div>
  );
}

function MarketLine({ item }: Props) {
  const [open, setOpen] = useState(false);
  const shareButton = useRef<HTMLButtonElement>(null);
  const entryChecked = useRef(false);
  const { category, id } = item;
  const crop = category === "crops";
  const market = useMarketBoard(crop ? "crops" : "shop");
  const { data } = market;
  const board =
    data && (crop ? "crops" in data && data.crops : "furniture" in data && data[category]);
  const quote = board && board.items.find((row) => row.itemId === id);
  // 已有分享时不挂载刷新按钮。记下本次进入的检查结果，避免换批后再触发自动补采。
  useEffect(() => {
    if (quote) entryChecked.current = true;
  }, [quote]);
  if (!board || !board.asOf) return null;
  if ("filterItemIds" in board && !quote && !board.filterItemIds?.includes(id)) return null;

  const interactive = !!board.contactUntil && !!board.version && !!quote;
  const showRefresh = crop || !quote;
  const summary = crop
    ? quote
      ? m.market_crops()
      : m.market_no_offer()
    : quote
      ? m.market_shared_by({ count: quote.publisherCount })
      : m.market_no_shares();
  return (
    <>
      <div
        className={cn(
          "relative inline-grid max-w-full min-w-0 items-center type-body @xs/page:gap-x-0.5",
          showRefresh ? "grid-cols-[minmax(0,auto)_auto_auto]" : "grid-cols-[minmax(0,auto)_auto]",
          "before:absolute before:-inset-s-2.5 before:top-1/2 before:h-4 before:-translate-y-1/2 before:border-s before:border-dashed before:border-border",
        )}
      >
        <button
          ref={shareButton}
          type="button"
          className={cn(
            "group/market flex min-h-7 min-w-0 flex-wrap items-center gap-x-2 rounded-sm text-start text-balance wrap-anywhere hyphens-auto tabular-nums focus-visible:control-focus enabled:cursor-pointer disabled:text-muted-foreground",
            crop && quote && "@max-xs/page:gap-x-0.5",
          )}
          disabled={!interactive}
          aria-label={crop ? undefined : [item.name, m.market_shops(), summary].join(" · ")}
          aria-haspopup="dialog"
          onClick={() => setOpen(true)}
        >
          {crop && quote && (
            <>
              <span className="sr-only">{m.market_max()}</span>
              <CropPrice
                crop={item}
                amount={quote.maxPrice}
                coin
                className="@max-xs/page:gap-0.5"
              />
            </>
          )}
          {crop && !quote && <span className="type-caption">{m.market_crops()}</span>}
          <span
            className={cn(
              "min-w-0",
              crop && quote && "type-caption",
              interactive &&
                "arrow-link group-hover/market:text-link group-focus-visible/market:text-link",
            )}
          >
            <span className="min-w-0">{summary}</span>
            {interactive && <ChevronRightIcon aria-hidden />}
          </span>
        </button>
        <MarketClock kind={crop ? "crops" : "shop"} board={board} itemId={id} />
        {showRefresh && (
          <RefreshOffer
            shareButton={crop ? undefined : shareButton}
            server={market.server}
            board={board}
            item={item}
            mismatch={market.mismatch}
            entryChecked={quote ? undefined : entryChecked}
          />
        )}
      </div>
      {open && board.contactUntil && (
        <OfferDialog
          fromDetail
          item={item}
          {...market}
          board={board}
          close={() => setOpen(false)}
        />
      )}
    </>
  );
}
