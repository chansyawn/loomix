import { useCallback, useMemo } from "react";
import type { MarketOffer } from "@loomix/schema/market";
import { serverZone, type GameServer } from "@/features/game-server/servers";
import { useClockTime } from "@/lib/use-minute-time";
import { m } from "@/paraglide/messages.js";
import { HintTooltip } from "@/ui/components/tooltip";
import { lastSeenLabel, marketTime, offerClock } from "./time";

// 同一份定时或单品采集的发布者共用时间，整表只安排最近一次变化。
export function useSeenTimes(offers: readonly MarketOffer[] | undefined, server: GameServer) {
  const times = useMemo(() => {
    const values = new Map<string, number>();
    for (const { lastSeenAt } of offers ?? []) {
      if (!values.has(lastSeenAt)) values.set(lastSeenAt, Date.parse(lastSeenAt));
    }
    return values;
  }, [offers]);
  const clock = useCallback((now: number) => offerClock(times.values(), now), [times]);
  const now = useClockTime(clock);
  const labels = new Map<string, { relative: string; exact: string }>();
  for (const [time, seen] of times) {
    if (Number.isFinite(seen))
      labels.set(time, {
        relative: lastSeenLabel(seen, now),
        exact: marketTime(server, seen, now),
      });
  }
  return labels;
}

export function SeenTime({
  server,
  time,
  relative,
  exact,
}: {
  server: GameServer;
  time: string;
  relative: string;
  exact: string;
}) {
  return (
    <HintTooltip
      label={[m.market_seen(), relative].join(" · ")}
      content={
        <span className="grid gap-1 tabular-nums">
          <time dateTime={time}>{exact}</time>
          <span>
            {m.server_time()} {serverZone(server)}
          </span>
        </span>
      }
    >
      <time dateTime={time} className="text-muted-foreground tabular-nums" data-hint-label>
        {relative}
      </time>
    </HintTooltip>
  );
}
