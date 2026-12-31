import { useState } from "react";
import { CropContent, cropColumns, type CropContentProps } from "@/features/market/crops";
import { useMarketBoard } from "@/features/market/data";
import { OfferDialog } from "@/features/market/offers";
import { CropPrice } from "@/features/market/prices";
import { ResourceImage } from "@/features/resources/resource-image";
import { m } from "@/paraglide/messages.js";
import { HomeMarketHeader } from "./market-header";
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
            className="@container/quote relative flex min-w-0 flex-col items-center gap-1 rounded-lg py-1 text-center wrap-anywhere hyphens-auto focus-visible:control-focus-inset enabled:cursor-pointer enabled:hover:text-link enabled:active:text-link"
            disabled={!board.contactUntil}
            onClick={() => select(crop.id)}
          >
            <ResourceImage
              image={crop.image}
              alt=""
              variant="sticker"
              className="w-(--entry-size) shrink-0"
            />
            <span className="max-w-full flex-1 type-name">{crop.name}</span>
            <span className="max-w-full type-caption">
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
            </span>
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
      <HomeMarketHeader board={market.data?.crops} />
      <CropContent key={market.server} market={market}>
        {(content) => <HomeQuotes {...content} />}
      </CropContent>
    </section>
  );
}
