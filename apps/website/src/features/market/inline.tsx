import { useRef, useState } from "react";
import { ChevronRightIcon } from "lucide-react";
import { useGameServer } from "@/features/game-server/use-game-server";
import { m } from "@/paraglide/messages.js";
import { cn } from "@/ui/lib/utils";
import type { SelectedItem } from "./format";
import { useMarketBoard } from "./data";
import { RefreshOffer } from "./refresh";
import { OfferDialog } from "./offers";
import { CropPrice } from "./prices";

type Props = { item: SelectedItem };

export function InlineMarket({ item }: Props) {
  const server = useGameServer();
  return <MarketLine key={server + item.id} item={item} />;
}

function MarketLine({ item }: Props) {
  const [open, setOpen] = useState(false);
  // 单次进入详情只检查一次。常规采集换版会重新挂载按钮，不能反复触发补采。
  const entryChecked = useRef(false);
  const { category, id } = item;
  const crop = category === "crops";
  const market = useMarketBoard(crop ? "crops" : "shop");
  const { data } = market;
  if (!data) return null;
  const board = crop ? "crops" in data && data.crops : "furniture" in data && data[category];
  if (!board || !board.asOf) return null;
  const quote = board.items.find((row) => row.itemId === id);
  if ("filterItemIds" in board && !quote && !board.filterItemIds?.includes(id)) return null;

  const interactive = !!board.contactUntil && !!board.version && !!quote;
  const label = crop ? m.market_crops() : m.market_shops();
  const summary = quote
    ? crop
      ? label
      : m.market_shared_by({ count: quote.publisherCount })
    : crop
      ? m.market_no_offer()
      : m.market_no_shares();
  return (
    <>
      <div className="inline-grid max-w-full min-w-0 grid-cols-[minmax(0,auto)_auto] items-center type-body @xs/page:gap-x-0.5">
        <button
          type="button"
          className={cn(
            "group/market flex min-h-7 min-w-0 items-center gap-2 rounded-sm text-start text-balance wrap-anywhere hyphens-auto tabular-nums focus-visible:control-focus enabled:cursor-pointer disabled:text-muted-foreground",
            crop && quote && "@max-xs/page:gap-0.5",
          )}
          disabled={!interactive}
          aria-haspopup="dialog"
          onClick={() => setOpen(true)}
        >
          {crop && quote ? (
            <>
              <span className="sr-only">{m.market_max()}</span>
              <CropPrice
                crop={item}
                amount={quote.maxPrice}
                coin
                className="@max-xs/page:gap-0.5"
              />
            </>
          ) : (
            <span className="type-caption">{label}</span>
          )}
          <span
            className={cn(
              "inline-flex min-w-0 items-center",
              crop && quote && "type-caption",
              interactive &&
                "inline-link group-hover/market:text-link group-focus-visible/market:text-link",
            )}
          >
            <span className="min-w-0">{summary}</span>
            {interactive && <ChevronRightIcon aria-hidden className="size-3.5 shrink-0" />}
          </span>
        </button>
        <RefreshOffer
          server={market.server}
          board={board}
          item={item}
          mismatch={market.mismatch}
          entryChecked={entryChecked}
        />
        {board.status === "delayed" && (
          <span className="col-span-full type-caption text-muted-foreground">
            {m.market_delayed()}
          </span>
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
