import { useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import type { CropItem, CropBoard } from "@loomix/schema/market";
import type { MarketCrop } from "@loomix/schema/website-resources";
import { CheckIcon, ChevronRightIcon } from "lucide-react";
import { m } from "@/paraglide/messages.js";
import { ResourceImage } from "@/features/resources/resource-image";
import { readWebsiteView } from "@/features/resources/views";
import { useResource } from "@/features/resources/use-resource";
import { useGameServer } from "@/features/game-server/use-game-server";
import { defaultShopId, shopLocation } from "@/features/shops/location";
import { RadioGroup, RadioGroupItem } from "@/ui/components/radio-group";
import { useMarketBoard, type MarketData } from "./data";
import { cropSummary } from "./format";
import { MarketStamp, MarketEmpty } from "./display";
import { CodePrice, CropPrice, RangeValue } from "./prices";
import { OfferDialog } from "./offers";
import styles from "./crops.module.css";

export type Crop = MarketCrop & { category: "crops"; quote?: CropItem };
export type CropContentProps = { board: CropBoard; market: MarketData<"crops">; crops: Crop[] };

async function cropRecords() {
  const crops = await readWebsiteView<MarketCrop[]>("market/crops");
  return new Map(crops.map((crop) => [crop.id, crop]));
}

export function CropContent({ children }: { children: (props: CropContentProps) => ReactNode }) {
  const market = useMarketBoard("crops");
  const board = market.data?.crops;
  const records = useResource(board?.asOf ? cropRecords : undefined);
  if (!board?.asOf || records?.status !== "ready")
    return (
      <MarketEmpty
        unsupported={board?.status === "unsupported"}
        loading={market.loading || records?.status === "loading"}
        reload={records?.status === "error" ? records.retry : market.reload}
      />
    );
  const quotes = new Map(board.items.map((row) => [row.itemId, row]));
  const ids = new Set([...(board.filterItemIds ?? []), ...quotes.keys()]);
  const crops: Crop[] = [];
  for (const id of ids) {
    const record = records.value.get(id);
    if (record) crops.push({ ...record, category: "crops", quote: quotes.get(id) });
  }
  if (!crops.length)
    return (
      <p role="status" className="type-caption">
        {m.market_no_offer()}
      </p>
    );
  return children({ board, market, crops });
}

function CardContent({ crop, codes, home }: { crop: Crop; codes: boolean; home?: boolean }) {
  const { quote, range } = crop;
  const { price, count } = cropSummary(quote, codes);
  return (
    <>
      <ResourceImage image={crop.image} alt="" variant="sticker" className={styles.image} />
      <span className={styles.stats}>
        <span className="type-name text-balance">{crop.name}</span>
        <span className={styles.best}>
          {price !== null ? (
            <>
              <span className="type-caption text-muted-foreground">{m.market_max()}</span>
              <CropPrice crop={crop} amount={price} />
            </>
          ) : (
            "—"
          )}
        </span>
        <span className={styles.hint}>
          {!quote ? (
            m.market_no_offer()
          ) : codes ? (
            m.market_codes({ count })
          ) : (
            <CodePrice crop={crop} quote={quote} />
          )}
        </span>
        {!home && range && (
          <span className={styles.range}>
            <span>{m.market_range()}</span> <RangeValue range={range} />
          </span>
        )}
      </span>
    </>
  );
}

function cardColumns(crops: Crop[]) {
  return { gridTemplateColumns: `repeat(${Math.min(3, crops.length)}, minmax(0, 1fr))` };
}

export function CropPicker({
  crops,
  selected,
  codes,
  select,
}: {
  crops: Crop[];
  selected: number;
  codes: boolean;
  select: (id: number) => void;
}) {
  return (
    <RadioGroup
      data-list-toolbar=""
      aria-label={m.market_crops()}
      value={selected}
      onValueChange={select}
      className={styles.cards}
      style={cardColumns(crops)}
    >
      {crops.map((crop) => (
        <label
          key={crop.id}
          className={styles.card}
          data-active={selected === crop.id || undefined}
        >
          <span className="sr-only">
            <RadioGroupItem value={crop.id} aria-label={crop.name} />
          </span>
          <CardContent crop={crop} codes={codes} />
          {selected === crop.id && <CheckIcon aria-hidden className={styles.check} />}
        </label>
      ))}
    </RadioGroup>
  );
}

function HomeQuotes({ board, market, crops, now }: CropContentProps & { now: number }) {
  const [selected, select] = useState<number>();
  const item = crops.find((crop) => crop.id === selected);
  return (
    <>
      <div className={styles.cards} data-home="" style={cardColumns(crops)}>
        {crops.map((crop) => (
          <button
            type="button"
            key={crop.id}
            className={styles.card}
            disabled={!board.contactUntil}
            onClick={() => select(crop.id)}
          >
            <CardContent crop={crop} codes={false} home />
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 type-caption text-muted-foreground">
        <MarketStamp board={board} demo={market.demo} countdownAt={now} />
        {crops.some((crop) => crop.regular) && <span>{m.market_baseline()}</span>}
      </div>
      {item && (
        <OfferDialog item={item} {...market} board={board} close={() => select(undefined)} />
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
      <CropContent key={server}>{(content) => <HomeQuotes {...content} now={now} />}</CropContent>
    </section>
  );
}
