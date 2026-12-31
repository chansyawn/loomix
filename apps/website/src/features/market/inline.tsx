import { useState } from "react";
import { ChevronRightIcon } from "lucide-react";
import type { MarketBoard } from "@loomix/schema/market";
import { useGameServer } from "@/features/game-server/use-game-server";
import { m } from "@/paraglide/messages.js";
import { cropHint, publisherHint } from "./format";
import { useMarketBoard } from "./data";
import { OfferDialog, type SelectedItem } from "./offers";

type Props = { item: SelectedItem };
export function InlineMarket({ item }: Props) {
  const server = useGameServer();
  return <MarketLine key={server + item.id} item={item} />;
}

function MarketLine({ item }: Props) {
  const [open, setOpen] = useState(false);
  const { category, id } = item;
  const market = useMarketBoard(category === "crops" ? "crops" : "shop");
  const data = market.data;
  let board: MarketBoard;
  let text: string;
  let lookup = false;
  let posted: boolean;
  if (!data) return null;
  if (category === "crops" && "crops" in data) {
    const quote = data.crops.items.find((row) => row.itemId === id);
    if (!quote && !data.crops.filterItemIds?.includes(id)) return null;
    posted = !!quote;
    board = data.crops;
    text = quote
      ? [m.market_max({ price: quote.maxPrice }), cropHint(quote)].filter(Boolean).join(" · ")
      : m.market_no_offer();
  } else if (category !== "crops" && "furniture" in data) {
    board = data[category];
    lookup = data[category].lookupEnabled;
    const item = data[category].items.find((row) => row.itemId === id);
    posted = !!item;
    text = publisherHint(item);
  } else return null;
  if (!board.asOf) return null;
  const label = category === "crops" ? m.market_crops() : m.market_shops();
  const interactive = !!board.contactUntil && (lookup || posted);
  return (
    <>
      <button
        type="button"
        className="group flex max-w-full flex-wrap items-center gap-x-2 rounded-sm py-0.5 text-start type-caption text-muted-foreground tabular-nums focus-visible:control-focus enabled:cursor-pointer enabled:hover:text-foreground"
        disabled={!interactive}
        onClick={() => setOpen(true)}
      >
        <span>{label}</span>
        <span className="inline-flex min-w-0 items-center group-enabled:inline-link">
          {text}
          {interactive && <ChevronRightIcon aria-hidden className="size-3.5 shrink-0" />}
        </span>
        {market.demo && <span>{m.market_demo()}</span>}
        {board.status === "delayed" && <span>{m.market_delayed()}</span>}
      </button>
      {open && interactive && (
        <OfferDialog
          item={item}
          {...market}
          board={board}
          lookup={lookup}
          close={() => setOpen(false)}
        />
      )}
    </>
  );
}
