import { hasMarketData, type CropBoard } from "@loomix/schema/market";
import { ChevronRightIcon } from "lucide-react";
import { EntryIconLink } from "@/features/entry-relations/links";
import { MarketHeading } from "@/features/market/heading";
import { defaultShopId, shopLocation } from "@/features/shops/location";
import { m } from "@/paraglide/messages.js";

export function HomeMarketHeader({ board, loading }: { board?: CropBoard; loading: boolean }) {
  const active = hasMarketData(board);
  return (
    <div className="flex min-h-6 items-center gap-2 px-2">
      <MarketHeading
        kind="crops"
        board={active ? board : undefined}
        loading={loading}
        className="flex-1"
      >
        <h2 className="type-title">
          <span className="journal-marker">{m.market_crops()}</span>
        </h2>
      </MarketHeading>
      {active && (
        <EntryIconLink
          label={m.market_all_offers()}
          destination={{ ...shopLocation(defaultShopId), search: { view: "crops" } }}
          className="ms-auto size-6 link-label"
        >
          <ChevronRightIcon className="size-4.5" aria-hidden />
        </EntryIconLink>
      )}
    </div>
  );
}
