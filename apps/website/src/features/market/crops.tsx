import type { ReactNode } from "react";
import { hasMarketData, type CropItem, type ActiveCropBoard } from "@loomix/schema/market";
import type { MarketCrop } from "@loomix/schema/website-resources";
import { m } from "@/paraglide/messages.js";
import { ResourceImage } from "@/features/resources/resource-image";
import { readWebsiteView } from "@/features/resources/views";
import { useResource } from "@/features/resources/use-resource";
import { RadioGroup, RadioGroupItem } from "@/ui/components/radio-group";
import type { MarketData } from "./data";
import { offerSummary } from "./format";
import { MarketEmpty } from "./display";
import { CropPrice } from "./prices";
import styles from "./crops.module.css";

export type Crop = MarketCrop & { category: "crops"; quote?: CropItem };
export type CropContentProps = {
  board: ActiveCropBoard;
  market: MarketData<"crops">;
  crops: Crop[];
};

async function cropRecords() {
  const crops = await readWebsiteView<MarketCrop[]>("market/crops");
  return new Map(crops.map((crop) => [crop.id, crop]));
}

export function CropContent({
  market,
  fallback,
  compact,
  children,
}: {
  market: MarketData<"crops">;
  fallback: ReactNode;
  compact?: boolean;
  children: (props: CropContentProps) => ReactNode;
}) {
  const board = market.data?.crops;
  const records = useResource(hasMarketData(board) ? cropRecords : undefined);
  if (market.loading) return fallback;
  if (!board) return <MarketEmpty compact={compact} reload={market.reload} />;
  if (!hasMarketData(board)) return <MarketEmpty compact={compact} status={board.status} />;
  if (!records || records.status === "loading") return fallback;
  if (records.status === "error") return <MarketEmpty compact={compact} reload={records.retry} />;
  const quotes = new Map(board.items.map((row) => [row.itemId, row]));
  const ids = new Set([...(board.filterItemIds ?? []), ...quotes.keys()]);
  const crops: Crop[] = [];
  for (const id of ids) {
    const record = records.value.get(id);
    if (record) crops.push({ ...record, category: "crops", quote: quotes.get(id) });
  }
  if (!crops.length) return <MarketEmpty compact={compact} status="unavailable" />;
  return children({ board, market, crops });
}

function CardContent({ crop, codes }: { crop: Crop; codes: boolean }) {
  const { quote } = crop;
  const { price } = offerSummary(quote, codes);
  return (
    <>
      <ResourceImage image={crop.image} alt="" variant="sticker" className={styles.image} />
      <span className={styles.name}>{crop.name}</span>
      <span className={styles.best}>
        {price !== null ? (
          <>
            <span className="sr-only">{codes ? m.market_code_max() : m.market_max()} </span>
            <CropPrice
              crop={crop}
              amount={price}
              className="max-w-full flex-wrap justify-center gap-y-0"
            />
          </>
        ) : (
          <>
            <span aria-hidden>—</span>
            <span className="sr-only">
              {codes && quote ? m.market_no_code_offer() : m.market_no_offer()}
            </span>
          </>
        )}
      </span>
    </>
  );
}

export function cropColumns(crops: Crop[]) {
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
      style={cropColumns(crops)}
    >
      {crops.map((crop) => (
        <label
          key={crop.id}
          className={styles.card}
          data-touch-feedback=""
          data-active={selected === crop.id || undefined}
        >
          <span className="sr-only">
            <RadioGroupItem value={crop.id} />
          </span>
          <CardContent crop={crop} codes={codes} />
        </label>
      ))}
    </RadioGroup>
  );
}
