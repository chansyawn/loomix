import { useState, type ReactNode } from "react";
import { ChevronRightIcon } from "lucide-react";
import { useGameServer } from "@/features/game-server/use-game-server";
import { m } from "@/paraglide/messages.js";
import { cn } from "@/ui/lib/utils";
import { shopShareLabel, type SelectedItem } from "./format";
import { useMarketBoard } from "./data";
import { useItemRefresh } from "./use-offers";
import { MarketClock } from "./heading";
import { OfferDialog } from "./offers";
import { CropPrice } from "./prices";
import { currentMarketItem } from "./validity";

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
  const { category, id } = item;
  const crop = category === "crops";
  const market = useMarketBoard(crop ? "crops" : "shop");
  const { data } = market;
  const board =
    data && ("crops" in data ? data.crops : category !== "crops" ? data[category] : undefined);
  const current = currentMarketItem(board, id);
  const quote = current?.quote;
  const refresh = useItemRefresh(market.server, item, current);
  const dialog = open && (
    <OfferDialog fromDetail item={item} {...market} board={board} close={() => setOpen(false)} />
  );
  const summary =
    !quote && refresh.pending
      ? m.market_refreshing()
      : crop
        ? quote
          ? m.market_crops()
          : m.market_no_offer()
        : shopShareLabel(quote?.publisherCount, current?.board.checkedAt[id]);
  return (
    <>
      {current && (
        <div
          className={cn(
            "relative inline-grid max-w-full min-w-0 grid-cols-[minmax(0,auto)_auto] items-center type-body @xs/page:gap-x-0.5",
            "before:absolute before:-inset-s-2.5 before:top-1/2 before:h-4 before:-translate-y-1/2 before:border-s before:border-dashed before:border-border",
          )}
        >
          <button
            type="button"
            className={cn(
              "group/market flex min-h-7 min-w-0 cursor-pointer flex-wrap items-center gap-x-2 rounded-sm text-start text-balance wrap-anywhere hyphens-auto tabular-nums focus-visible:control-focus",
              !quote && "text-muted-foreground",
              crop && quote && "@max-xs/page:gap-x-0.5",
            )}
            aria-busy={refresh.pending}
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
            <span className="arrow-link min-w-0 type-caption text-inherit group-hover/market:text-link group-focus-visible/market:text-link group-active/market:text-link">
              <span className="min-w-0">{summary}</span>
              <ChevronRightIcon aria-hidden />
            </span>
          </button>
          <MarketClock kind={crop ? "crops" : "shop"} board={current.board} itemId={id} />
        </div>
      )}
      {dialog}
    </>
  );
}
