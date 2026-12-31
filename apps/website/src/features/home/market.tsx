import { useState } from "react";
import { CropContent, cropColumns, type CropContentProps } from "@/features/market/crops";
import { useMarketBoard } from "@/features/market/data";
import { OfferDialog } from "@/features/market/offers";
import { CropPrice } from "@/features/market/prices";
import { m } from "@/paraglide/messages.js";
import { HomeMarketHeader } from "./market-header";
import { SummaryContent, SummarySkeleton } from "./summary";
import styles from "./home.module.css";

function HomeQuotes({ board, market, crops }: CropContentProps) {
  const [selected, select] = useState<number>();
  const item = crops.find((crop) => crop.id === selected);
  return (
    <>
      <div className={styles.marketCrops} style={cropColumns(crops)}>
        {crops.map((crop) => (
          <button
            type="button"
            key={crop.id}
            className={`${styles.summaryEntry} @container/quote`}
            aria-haspopup="dialog"
            data-touch-feedback=""
            disabled={!board.contactUntil}
            onClick={() => select(crop.id)}
          >
            <SummaryContent image={crop.image} name={crop.name}>
              {crop.quote ? (
                <>
                  <span className="sr-only">{m.market_max()} </span>
                  <CropPrice
                    crop={crop}
                    amount={crop.quote.maxPrice}
                    className="max-w-full flex-wrap justify-center gap-y-0 @max-[5.5rem]/quote:gap-x-0.5"
                  />
                </>
              ) : (
                m.market_no_offer()
              )}
            </SummaryContent>
          </button>
        ))}
      </div>
      {item && (
        <OfferDialog item={item} {...market} board={board} close={() => select(undefined)} />
      )}
    </>
  );
}

export function HomeMarket() {
  const market = useMarketBoard("crops");
  return (
    <section className={styles.summaryCard}>
      <HomeMarketHeader board={market.data?.crops} loading={market.loading} />
      <CropContent key={market.server} market={market} fallback={<SummarySkeleton kind="crops" />}>
        {(content) => <HomeQuotes {...content} />}
      </CropContent>
    </section>
  );
}
