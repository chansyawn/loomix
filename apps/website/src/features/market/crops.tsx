import { useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import type { CropItem, CropBoard } from "@loomix/schema/market";
import { ChevronRightIcon } from "lucide-react";
import { m } from "@/paraglide/messages.js";
import { ResourceImage } from "@/features/resources/resource-image";
import { readWebsiteView } from "@/features/resources/views";
import { useResource } from "@/features/resources/use-resource";
import { useGameServer } from "@/features/game-server/use-game-server";
import type { PlantsTab } from "@/features/plants/data";
import { defaultShopId, shopLocation } from "@/features/shops/location";
import { useMarketBoard, type MarketData } from "./data";
import { cropHint, publisherHint } from "./format";
import { MarketStamp, MarketEmpty } from "./display";
import { RefreshOffer } from "./refresh";
import { OfferDialog, type SelectedItem } from "./offers";

export type CropContentProps = { board: CropBoard; market: MarketData<"crops">; crops: Crop[] };
async function plantRows() {
  const { rows } = await readWebsiteView<PlantsTab<"items">>("plants/items");
  return new Map(rows.map((row) => [row.id, row]));
}
export type Crop = { id: number; name: string; image: string | null; quote?: CropItem };
export function CropContent({
  children,
  countdownAt,
}: {
  children?: (props: CropContentProps) => ReactNode;
  countdownAt?: number;
}) {
  const market = useMarketBoard("crops");
  const board = market.data?.crops;
  const plants = useResource(board?.asOf ? plantRows : undefined);
  const [item, setItem] = useState<SelectedItem>();
  if (!board?.asOf || plants?.status !== "ready")
    return (
      <MarketEmpty
        unsupported={board?.status === "unsupported"}
        loading={market.loading || plants?.status === "loading"}
        reload={plants?.status === "error" ? plants.retry : market.reload}
      />
    );
  const ids = new Set([...(board.filterItemIds ?? []), ...board.items.map((row) => row.itemId)]);
  const crops = [...ids].flatMap((id) => {
    const record = plants.value.get(id);
    return record
      ? [
          {
            id,
            name: record.name,
            image: record.image,
            quote: board.items.find((row) => row.itemId === id),
          },
        ]
      : [];
  });
  return (
    <>
      {crops.length ? (
        <div
          data-list-toolbar={children ? "" : undefined}
          className="grid grid-cols-[repeat(auto-fit,minmax(min(4.5rem,100%),1fr))] gap-1.5"
        >
          {crops.map(({ id, name, image, quote }) => (
            <div
              key={id}
              className="@container/market-card flex min-w-0 flex-wrap content-start items-center justify-center rounded-xl bg-muted/50 text-center"
            >
              <button
                type="button"
                disabled={!board.contactUntil}
                className="@container/crop grid w-full min-w-0 items-center self-stretch rounded-xl text-center wrap-anywhere tabular-nums focus-visible:control-focus enabled:cursor-pointer enabled:hover:bg-muted @min-[21rem]/market-card:flex-1"
                onClick={() => setItem({ id, name, category: "crops" })}
              >
                <div className="grid items-center justify-items-center gap-0.5 px-1 py-2 @min-[18rem]/crop:grid-cols-[auto_1fr_auto] @min-[18rem]/crop:gap-2 @min-[18rem]/crop:p-3">
                  <ResourceImage
                    image={image}
                    alt=""
                    variant="sticker"
                    className={children ? "size-12" : "size-9"}
                  />
                  <span className="grid gap-0.5 @min-[18rem]/crop:justify-self-start @min-[18rem]/crop:text-start">
                    <span className="type-name">{name}</span>
                    {children && quote && (
                      <span className="hidden type-caption text-muted-foreground @min-[18rem]/crop:block">
                        {publisherHint(quote)}
                      </span>
                    )}
                  </span>
                  <span className="grid gap-0.5 @min-[18rem]/crop:text-end">
                    <strong className="font-heading text-lg">
                      {quote ? m.market_max({ price: quote.maxPrice }) : "—"}
                    </strong>
                    <span className="type-caption text-muted-foreground">
                      {quote ? cropHint(quote) : m.market_no_offer()}
                    </span>
                  </span>
                </div>
              </button>
              {children && (
                <RefreshOffer
                  className="mb-1.5 @min-[21rem]/market-card:me-2 @min-[21rem]/market-card:mb-0"
                  server={market.server}
                  item={{ id, name, category: "crops" }}
                  board={board}
                  mismatch={market.mismatch}
                />
              )}
            </div>
          ))}
        </div>
      ) : (
        <p className="type-caption">{m.market_no_offer()}</p>
      )}
      {!children && <MarketStamp board={board} demo={market.demo} countdownAt={countdownAt} />}
      {children?.({ board, market, crops })}
      {item && (
        <OfferDialog item={item} {...market} board={board} close={() => setItem(undefined)} />
      )}
    </>
  );
}

export function HomeMarket({ now }: { now: number }) {
  const server = useGameServer();
  return (
    <section className="grid min-w-0 gap-2 card-surface p-3 shadow-paper">
      <div className="flex flex-wrap items-center justify-between gap-1">
        <h2 className="type-name">
          <span className="journal-marker">{m.market_crops()}</span>
        </h2>
        <Link
          {...shopLocation(defaultShopId)}
          search={{ view: "crops" }}
          className="inline-flex items-center inline-link type-caption"
        >
          {m.market_all()}
          <ChevronRightIcon className="size-3.5" aria-hidden />
        </Link>
      </div>
      <CropContent key={server} countdownAt={now} />
    </section>
  );
}
