import { useId, useState } from "react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/ui/components/tooltip";
import type { ShopPurchaseQuotes } from "@loomix/schema/website-views/omnidex/data/purchase-quotes";
import { ResourceImage } from "@/features/resources/resource-image";

function PriceTooltip({
  shop,
  price,
}: {
  shop: ShopPurchaseQuotes;
  price: ShopPurchaseQuotes["prices"][number];
}) {
  const [open, setOpen] = useState(false);
  const tooltipId = useId();
  const note = price.note ? `（${price.note}）` : "";
  return (
    <Tooltip open={open} onOpenChange={setOpen}>
      <TooltipTrigger
        aria-label={`${price.priceLabel}${note}`}
        aria-describedby={open ? tooltipId : undefined}
        closeOnClick={false}
        onClick={() => setOpen(true)}
        className="max-w-full cursor-help"
      >
        <span className="flex items-center gap-1 text-left tabular-nums">
          {price.currencyImage && (
            <ResourceImage
              image={price.currencyImage}
              name=""
              variant="thumbnail"
              className="size-5 shrink-0"
            />
          )}
          <span>
            {price.amountLabel}
            {note && <span className="text-muted-foreground">{note}</span>}
          </span>
        </span>
      </TooltipTrigger>
      <TooltipContent id={tooltipId} role="tooltip">
        <span className="grid gap-1">
          <span>{shop.name}</span>
          {shop.paymentNote && <span>{shop.paymentNote}</span>}
        </span>
      </TooltipContent>
    </Tooltip>
  );
}

export function PurchasePrices({ shops }: { shops: readonly ShopPurchaseQuotes[] }) {
  const prices = shops
    .flatMap((shop) => shop.prices.map((price) => ({ shop, price })))
    .sort((left, right) => Number(left.price.note !== null) - Number(right.price.note !== null));
  return (
    <ul className="flex flex-wrap items-center gap-x-3 gap-y-1 py-1">
      {prices.map(({ shop, price }) => (
        <li key={`${shop.id}:${price.key}`} className="flex max-w-full min-w-0">
          <PriceTooltip shop={shop} price={price} />
        </li>
      ))}
    </ul>
  );
}
