import { useHydrated } from "@tanstack/react-router";
import type { EmptyBoard, MarketStatus } from "@loomix/schema/market";
import { ArrowUpRightIcon, ClockAlertIcon, RotateCwClockIcon } from "lucide-react";
import { m } from "@/paraglide/messages.js";
import { Button } from "@/ui/components/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/ui/components/empty";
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
  if (status === "unavailable") return m.market_query_unavailable();
  if (status === "pending") return m.market_pending();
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

export function MarketEmpty(props: (EmptyBoard | { reload: () => void }) & { compact?: boolean }) {
  const waiting = "status" in props && props.status === "pending";
  const Icon = waiting ? RotateCwClockIcon : ClockAlertIcon;
  const { compact } = props;
  const title = "reload" in props ? m.market_down() : emptyLabel(props.status);
  const action =
    "reload" in props ? (
      <Button size="sm" onClick={props.reload}>
        {m.retry()}
      </Button>
    ) : (
      <OfficialLink />
    );
  const icon = (
    <Icon
      aria-hidden
      className={waiting ? "size-5 text-muted-foreground" : "size-5 text-warning"}
    />
  );
  if (compact)
    return (
      <div
        role="status"
        className="flex min-h-24 flex-col items-center justify-center gap-1 p-2 text-center type-caption text-balance"
      >
        {icon}
        <span>{title}</span>
        {waiting && <span className="text-muted-foreground">{m.market_auto_update()}</span>}
        {action}
      </div>
    );
  return (
    <Empty role="status">
      <EmptyHeader>
        <EmptyMedia variant="icon">{icon}</EmptyMedia>
        <EmptyTitle>{title}</EmptyTitle>
        {waiting && <EmptyDescription>{m.market_auto_update()}</EmptyDescription>}
      </EmptyHeader>
      {action}
    </Empty>
  );
}
