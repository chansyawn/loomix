import { useRef, useState, type ReactNode } from "react";
import { ChevronRightIcon } from "lucide-react";
import type { CropBoard, ShopBoard } from "@loomix/schema/market";
import { useGameServer } from "@/features/game-server/use-game-server";
import { m } from "@/paraglide/messages.js";
import { publisherHint, type SelectedItem } from "./format";
import { useMarketBoard } from "./data";
import { RefreshOffer } from "./refresh";
import { OfferDialog } from "./offers";
import { CodePrice, CropPrice } from "./prices";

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
  const market = useMarketBoard(category === "crops" ? "crops" : "shop");
  const data = market.data;
  let board: CropBoard | ShopBoard;
  let content: ReactNode;
  if (!data) return null;
  if (category === "crops" && "crops" in data) {
    const quote = data.crops.items.find((row) => row.itemId === id);
    if (!quote && !data.crops.filterItemIds?.includes(id)) return null;
    board = data.crops;
    content = quote && (
      <>
        <span className="inline-flex items-baseline gap-1">
          {m.market_max()} <CropPrice crop={item} amount={quote.maxPrice} />
        </span>
        {quote.withCodeCount !== null && (
          <span className="inline-flex flex-wrap items-baseline gap-x-1">
            <span aria-hidden className="hidden @min-[17rem]/market-line:inline">
              ·
            </span>
            <CodePrice crop={item} quote={quote} />
          </span>
        )}
      </>
    );
  } else if (category !== "crops" && "furniture" in data) {
    board = data[category];
    const quote = board.items.find((row) => row.itemId === id);
    content = quote && publisherHint(quote);
  } else return null;
  if (!board.asOf) return null;
  const label = category === "crops" ? m.market_crops() : m.market_shops();
  const interactive = !!board.contactUntil && !!content;
  return (
    <>
      <div className="@container/market-line flex flex-wrap items-center gap-x-1.5 gap-y-0.5 type-caption text-muted-foreground">
        <span>{label}</span>
        {market.demo && <span>{m.market_demo()}</span>}
        <button
          type="button"
          className="flex max-w-[calc(100%-2.25rem)] min-w-0 flex-wrap items-center gap-x-1 rounded-sm py-0.5 text-start wrap-anywhere tabular-nums focus-visible:control-focus enabled:cursor-pointer enabled:text-link enabled:hover:underline"
          disabled={!interactive}
          onClick={() => setOpen(true)}
        >
          {content ?? m.market_no_offer()}
          {interactive && <ChevronRightIcon aria-hidden className="size-3.5 shrink-0" />}
        </button>
        {board.status === "delayed" && <span>{m.market_delayed()}</span>}
        <RefreshOffer
          server={market.server}
          board={board}
          item={item}
          mismatch={market.mismatch}
          entryChecked={entryChecked}
        />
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
