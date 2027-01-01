import { useHydrated } from "@tanstack/react-router";
import { ArrowUpRightIcon, ClockIcon } from "lucide-react";
import type { MarketBoard } from "@loomix/schema/market";
import { useMinuteTime } from "@/lib/use-minute-time";
import { m } from "@/paraglide/messages.js";
import { Button } from "@/ui/components/button";
import { HintTooltip } from "@/ui/components/tooltip";
import { starmigoMarket } from "@/features/game-server/starmigo-market";
import { serverZone } from "@/features/game-server/servers";
import { useGameServer } from "@/features/game-server/use-game-server";
import { changeTime, marketCountdown, marketTime, updateLabel } from "./time";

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

export function ContactDeadline({ until }: { until: string }) {
  const server = useGameServer();
  const now = useMinuteTime();
  const label = m.market_until({ time: changeTime(server, Date.parse(until), now) });
  return (
    <HintTooltip label={label} content={<time dateTime={until}>{label}</time>}>
      <span className="flex size-6 items-center justify-center">
        <ClockIcon aria-hidden className="size-3.5" />
      </span>
    </HintTooltip>
  );
}

export function useMarketStamp(board: MarketBoard, kind: "crops" | "shop") {
  const server = useGameServer();
  const { asOf, refreshEndAt } = board;
  const sampled = asOf ? Date.parse(asOf) : 0;
  const end = refreshEndAt ? Date.parse(refreshEndAt) : 0;
  const sampleTime = useMinuteTime({ anchor: sampled });
  const now = useMinuteTime({ anchor: end });
  const change = marketCountdown(server, kind, end, now);
  if (!asOf || !Number.isFinite(sampled)) return null;
  const updated =
    board.status === "delayed"
      ? m.market_sample({ time: marketTime(server, sampled) })
      : updateLabel(sampled, sampleTime);
  return {
    updated,
    sample: <time dateTime={asOf}>{updated}</time>,
    change:
      refreshEndAt && change
        ? {
            label: change.label,
            detail: (
              <span className="block text-center tabular-nums">
                <time dateTime={refreshEndAt}>{change.exact}</time>
                <span className="block">
                  {m.server_time()} {serverZone(server)}
                </span>
              </span>
            ),
          }
        : null,
  };
}

export function MarketStamp({ board, kind }: { board: MarketBoard; kind: "crops" | "shop" }) {
  const stamp = useMarketStamp(board, kind);
  if (!stamp) return null;
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 type-caption text-muted-foreground tabular-nums">
      {board.status === "delayed" && (
        <span>{board.contactUntil ? m.market_update_delayed() : m.market_delayed()}</span>
      )}
      <div className="-mx-1 flex min-w-0 flex-wrap items-center gap-x-4 overflow-x-clip px-1">
        {stamp.sample}
        {stamp.change && (
          <span className="relative inline-flex min-w-0 items-center">
            <span aria-hidden className="absolute inset-e-full w-4 text-center">
              ·
            </span>
            <HintTooltip label={stamp.change.label} content={stamp.change.detail} />
          </span>
        )}
      </div>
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
