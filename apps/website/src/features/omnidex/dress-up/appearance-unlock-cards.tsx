import type { DressUpAppearance } from "./model";
import { CardFaceImage } from "@/features/resources/card-face-image";
import { CardAcquisitionHints } from "../card-acquisition-hints";
import { CardPrices } from "../entry-detail/card-prices";
import type { CardPriceIndex } from "../entry-detail/card-price-data";

export function AppearanceUnlockCards({
  appearance,
  prices,
}: {
  appearance: DressUpAppearance;
  prices?: CardPriceIndex;
}) {
  return (
    <ul className="grid gap-4">
      {appearance.unlockCards.map((card) => (
        <li key={card.id} className="flex items-center gap-4">
          {card.background && (
            <CardFaceImage
              background={card.background}
              image={appearance.image}
              className="aspect-212/252 w-16 sm:w-20"
            />
          )}
          <div className="grid min-w-0 gap-1">
            <span className="font-medium">{card.name}</span>
            <CardAcquisitionHints hints={card.acquisitionHints} />
            <CardPrices id={card.id} name={card.name} prices={prices} />
          </div>
        </li>
      ))}
    </ul>
  );
}
