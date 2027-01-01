import { useCallback, useMemo } from "react";
import type { MarketOffer } from "@loomix/schema/market";
import { useClockTime } from "@/lib/use-minute-time";
import { lastSeenLabel, offerClock } from "./time";

// 同一份定时或单品采集的发布者共用时间，整表只安排最近一次变化。
export function useSeenTimes(offers: readonly MarketOffer[] | undefined) {
  const times = useMemo(() => {
    const values = new Map<string, number>();
    for (const { lastSeenAt } of offers ?? []) {
      if (!values.has(lastSeenAt)) values.set(lastSeenAt, Date.parse(lastSeenAt));
    }
    return values;
  }, [offers]);
  const clock = useCallback((now: number) => offerClock(times.values(), now), [times]);
  const now = useClockTime(clock);
  const labels = new Map<string, string>();
  for (const [time, seen] of times) {
    if (Number.isFinite(seen)) labels.set(time, lastSeenLabel(seen, now));
  }
  return labels;
}
