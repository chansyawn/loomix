import { useState } from "react";
import { CropContent, cropColumns, type Crop } from "@/features/market/crops";
import { useMarketBoard } from "@/features/market/data";
import { OfferDialog } from "@/features/market/offers";
import { CropPrice } from "@/features/market/prices";
import { m } from "@/paraglide/messages.js";
import { HomeMarketHeader } from "./market-header";
import { SummaryContent, SummarySkeleton } from "./summary";
import styles from "./home.module.css";

export function HomeMarket() {
  const market = useMarketBoard("crops");
  const [item, select] = useState<Crop>();
  return (
    <section className={styles.summaryCard}>
      <HomeMarketHeader board={market.data?.crops} loading={market.loading} />
      <CropContent compact market={market} fallback={<SummarySkeleton kind="crops" />}>
        {({ crops }) => (
          <div className={styles.marketCrops} style={cropColumns(crops)}>
            {crops.map(({ quote, ...crop }) => (
              <button
                type="button"
                key={crop.id}
                className={`${styles.summaryEntry} @container/quote`}
                aria-haspopup="dialog"
                data-touch-feedback=""
                onClick={() => select(crop)}
              >
                <SummaryContent image={crop.image} name={crop.name}>
                  {quote ? (
                    <>
                      <span className="sr-only">{m.market_max()} </span>
                      <CropPrice
                        crop={crop}
                        amount={quote.maxPrice}
                        className="max-w-full flex-wrap justify-center gap-y-0 @max-[5.5rem]/quote:gap-x-0.5"
                      />
                    </>
                  ) : (
                    <>
                      <span aria-hidden>—</span>
                      <span className="sr-only">{m.market_no_offer()}</span>
                    </>
                  )}
                </SummaryContent>
              </button>
            ))}
          </div>
        )}
      </CropContent>
      {item && (
        <OfferDialog
          item={item}
          {...market}
          board={market.data?.crops}
          close={() => select(undefined)}
        />
      )}
    </section>
  );
}
