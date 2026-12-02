import type { ClothingAppearance } from "../omnidex-view";
import { CardFaceImage } from "../omnidex/card-face-image";
import { CardAcquisitionHints } from "../omnidex/card-acquisition-hints";

export function AppearanceUnlockCards({ appearance }: { appearance: ClothingAppearance }) {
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
            {card.shops.map((shop) => (
              <div key={shop.id} className="text-sm">
                <span>{shop.name}</span>
                {shop.prices.map((price) => (
                  <p key={price.key} className="tabular-nums">
                    {price.priceLabel}
                    {price.note && `（${price.note}）`}
                  </p>
                ))}
                {shop.paymentNote && <p className="text-muted-foreground">{shop.paymentNote}</p>}
              </div>
            ))}
          </div>
        </li>
      ))}
    </ul>
  );
}
