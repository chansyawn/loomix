import { useRef, useState } from "react";
import { ChevronRightIcon } from "lucide-react";
import type { MarketBoard } from "@loomix/schema/market";
import { useGameServer } from "@/features/game-server/use-game-server";
import { m } from "@/paraglide/messages.js";
import { cropHint, publisherHint } from "./format";
import { useMarketBoard } from "./data";
import { RefreshOffer } from "./refresh";
import { OfferDialog, type SelectedItem } from "./offers";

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
  let board: MarketBoard;
  let text: string;
  if (!data) return null;
  if (category === "crops" && "crops" in data) {
    const quote = data.crops.items.find((row) => row.itemId === id);
    if (!quote && !data.crops.filterItemIds?.includes(id)) return null;
    board = data.crops;
    text = quote
      ? [m.market_max({ price: quote.maxPrice }), cropHint(quote)].filter(Boolean).join(" · ")
      : m.market_no_offer();
  } else if (category !== "crops" && "furniture" in data) {
    board = data[category];
    const item = data[category].items.find((row) => row.itemId === id);
    text = publisherHint(item);
  } else return null;
  if (!board.asOf) return null;
  const label = category === "crops" ? m.market_crops() : m.market_shops();
  const interactive = !!board.contactUntil;
  return (
    <>
      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
        <button
          type="button"
          className="group flex max-w-full min-w-0 flex-wrap items-center gap-x-2 rounded-sm py-0.5 text-start type-caption wrap-anywhere text-muted-foreground tabular-nums focus-visible:control-focus enabled:max-w-[calc(100%-2.25rem)] enabled:cursor-pointer enabled:hover:text-foreground"
          disabled={!interactive}
          onClick={() => setOpen(true)}
        >
          <span>{label}</span>
          {market.demo && <span>{m.market_demo()}</span>}
          <span className="inline-flex min-w-0 items-center group-enabled:inline-link">
            {text}
            {interactive && <ChevronRightIcon aria-hidden className="size-3.5 shrink-0" />}
          </span>
          {board.status === "delayed" && <span>{m.market_delayed()}</span>}
        </button>
        <RefreshOffer
          server={market.server}
          board={board}
          item={item}
          mismatch={market.mismatch}
          entryChecked={entryChecked}
        />
      </div>
      {open && interactive && (
        <OfferDialog item={item} {...market} board={board} close={() => setOpen(false)} />
      )}
    </>
  );
}
