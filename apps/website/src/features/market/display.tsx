import { useHydrated } from "@tanstack/react-router";
import type { EmptyBoard, MarketStatus } from "@loomix/schema/market";
import { ArrowUpRightIcon } from "lucide-react";
import { m } from "@/paraglide/messages.js";
import { Button } from "@/ui/components/button";
import { Empty, EmptyDescription } from "@/ui/components/empty";
import { starmigoMarket } from "@/features/game-server/starmigo-market";
import { useGameServer } from "@/features/game-server/use-game-server";

export function OfficialLink() {
  const market = starmigoMarket(useGameServer());
  const hydrated = useHydrated();
  return (
    <a
      {...(hydrated && market.link)}
      aria-description={m.starmigo_market_description({ platform: market.platform })}
      className="arrow-link type-caption"
    >
      {m.starmigo_market()}
      <ArrowUpRightIcon aria-hidden />
    </a>
  );
}

export function emptyLabel(status?: MarketStatus) {
  if (status === "unsupported") return m.market_unsupported();
  if (status === "unavailable") return m.market_pending();
  return m.market_down();
}

export function OfferEmpty({ message, reload }: { message: string; reload?: () => void }) {
  return (
    <Empty role="status" className="row-span-2">
      <EmptyDescription>{message}</EmptyDescription>
      {reload && (
        <Button size="sm" onClick={reload}>
          {m.retry()}
        </Button>
      )}
    </Empty>
  );
}

export function MarketEmpty(props: EmptyBoard | { reload: () => void }) {
  return (
    <div
      className="flex min-h-24 flex-col items-center justify-center gap-1 px-2 text-center type-caption text-balance text-muted-foreground"
      role="status"
    >
      {"reload" in props ? (
        <>
          <span>{m.market_down()}</span>
          <Button size="sm" onClick={props.reload}>
            {m.retry()}
          </Button>
        </>
      ) : (
        <>
          <span>{emptyLabel(props.status)}</span>
          <OfficialLink />
        </>
      )}
    </div>
  );
}
