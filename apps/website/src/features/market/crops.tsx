import type { ReactNode } from "react";
import type { CropItem, CropBoard } from "@loomix/schema/market";
import type { MarketCrop } from "@loomix/schema/website-resources";
import { CheckIcon } from "lucide-react";
import { m } from "@/paraglide/messages.js";
import { ResourceImage } from "@/features/resources/resource-image";
import { readWebsiteView } from "@/features/resources/views";
import { useResource } from "@/features/resources/use-resource";
import { RadioGroup, RadioGroupItem } from "@/ui/components/radio-group";
import type { MarketData } from "./data";
import { cropSummary } from "./format";
import { MarketEmpty } from "./display";
import { CodePrice, CropPrice, RangeValue } from "./prices";
import styles from "./crops.module.css";

export type Crop = MarketCrop & { category: "crops"; quote?: CropItem };
export type CropContentProps = { board: CropBoard; market: MarketData<"crops">; crops: Crop[] };

async function cropRecords() {
  const crops = await readWebsiteView<MarketCrop[]>("market/crops");
  return new Map(crops.map((crop) => [crop.id, crop]));
}

export function CropContent({
  market,
  fallback,
  children,
}: {
  market: MarketData<"crops">;
  fallback?: ReactNode;
  children: (props: CropContentProps) => ReactNode;
}) {
  const board = market.data?.crops;
  const records = useResource(board?.asOf ? cropRecords : undefined);
  const loading = market.loading || records?.status === "loading";
  if (loading && fallback) return fallback;
  if (!board?.asOf || records?.status !== "ready")
    return (
      <MarketEmpty
        unsupported={board?.status === "unsupported"}
        loading={loading}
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

function CardContent({ crop, codes }: { crop: Crop; codes: boolean }) {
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
        {range && (
          <span className={styles.range}>
            <span>{m.market_range()}</span> <RangeValue range={range} />
          </span>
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
