import { useHydrated } from "@tanstack/react-router";
import { ArrowUpRightIcon } from "lucide-react";
import { m } from "@/paraglide/messages.js";
import { Button } from "@/ui/components/button";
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

export function MarketEmpty({
  loading,
  reload,
  unsupported,
}: {
  loading: boolean;
  reload: () => void;
  unsupported?: boolean;
}) {
  return (
    <div
      className="flex flex-wrap items-center gap-2 type-caption text-muted-foreground"
      role="status"
    >
      {loading ? (
        m.loading()
      ) : (
        <>
          <span>{unsupported ? m.market_unsupported() : m.market_down()}</span>
          {!unsupported && (
            <Button size="sm" onClick={reload}>
              {m.retry()}
            </Button>
          )}
          <OfficialLink />
        </>
      )}
    </div>
  );
}
