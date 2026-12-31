import { ServerSwitch } from "@/features/game-server/server-switch";
import type { ReactNode } from "react";
import { ArrowUpRightIcon, ClockIcon } from "lucide-react";
import type { MarketBoard } from "@loomix/schema/market";
import { m } from "@/paraglide/messages.js";
import { getLocale } from "@/paraglide/runtime.js";
import { Button } from "@/ui/components/button";
import { starmigoMarket } from "@/features/game-server/starmigo-market";
import { gameServers, type GameServer } from "@/features/game-server/servers";
import { useGameServer } from "@/features/game-server/use-game-server";

export function marketTime(server: GameServer, value: string) {
  return new Date(Date.parse(value) + gameServers[server].utcOffset * 3600000).toLocaleTimeString(
    getLocale(),
    { timeZone: "UTC", hour: "2-digit", minute: "2-digit", hourCycle: "h23" },
  );
}

export function MarketToolbar({ children }: { children: ReactNode }) {
  const server = useGameServer();
  return (
    <div data-list-toolbar="" className="flex flex-wrap items-center justify-between gap-2">
      {children}
      <div className="@container/server ms-auto grid w-60 max-w-full shrink-0">
        <ServerSwitch server={server} />
      </div>
    </div>
  );
}

export function OfficialLink() {
  const market = starmigoMarket(useGameServer());
  return (
    <a {...market.link} className="inline-flex items-center gap-0.5 inline-link type-caption">
      {m.starmigo_market()}
      <ArrowUpRightIcon aria-hidden className="size-3.5" />
    </a>
  );
}

export function ContactDeadline({ until }: { until: string }) {
  const server = useGameServer();
  return (
    <span className="inline-flex items-center gap-1 type-caption text-muted-foreground">
      <ClockIcon aria-hidden className="size-3.5 shrink-0" />
      <time className="wrap-anywhere tabular-nums" dateTime={until}>
        {m.market_until({ time: marketTime(server, until) })}
      </time>
    </span>
  );
}

export function MarketStamp({
  board,
  demo,
  countdownAt,
}: {
  board: MarketBoard;
  demo: boolean;
  countdownAt?: number;
}) {
  const server = useGameServer();
  const minutes =
    board.refreshEndAt && countdownAt
      ? Math.max(0, Math.ceil((Date.parse(board.refreshEndAt) - countdownAt) / 60000))
      : 0;
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 type-caption text-muted-foreground tabular-nums">
      {demo && <strong>{m.market_demo()}</strong>}
      {board.status === "delayed" && <span>{m.market_delayed()}</span>}
      {board.asOf && <span>{m.market_sample({ time: marketTime(server, board.asOf) })}</span>}
      {board.refreshEndAt && (
        <time dateTime={board.refreshEndAt}>
          {m.market_refresh({ time: marketTime(server, board.refreshEndAt) })}
          {minutes > 0 &&
            " · " +
              m.server_reset_countdown({
                hours: Math.floor(minutes / 60),
                minutes: String(minutes % 60).padStart(2, "0"),
              })}
        </time>
      )}
    </div>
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
