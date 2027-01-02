import { useCallback, useSyncExternalStore } from "react";

const minute = 60_000;

type Clock = (now: number) => { current: number; next: number };

function subscribe(update: () => void, clock: Clock) {
  let timer: ReturnType<typeof setTimeout>;
  function schedule() {
    clearTimeout(timer);
    if (document.hidden) return;
    const now = Date.now();
    const { next } = clock(now);
    timer = setTimeout(refresh, next - now);
  }
  function refresh() {
    schedule();
    update();
  }
  schedule();
  document.addEventListener("visibilitychange", refresh);
  window.addEventListener("pageshow", refresh);
  return () => {
    clearTimeout(timer);
    document.removeEventListener("visibilitychange", refresh);
    window.removeEventListener("pageshow", refresh);
  };
}

export function useClockTime(clock: Clock, initialTime?: number) {
  const listen = useCallback((update: () => void) => subscribe(update, clock), [clock]);
  return useSyncExternalStore(
    listen,
    () => clock(Date.now()).current,
    initialTime === undefined ? undefined : () => initialTime,
  );
}

// 时钟按整分走，经过时间和倒计时则从对应事件发生的秒数起算。
export function useMinuteTime({
  initialTime,
  anchor = 0,
}: { initialTime?: number; anchor?: number } = {}) {
  const offset = Number.isFinite(anchor) ? anchor % minute : 0;
  const clock = useCallback(
    (now: number) => {
      const current = Math.floor((now - offset) / minute) * minute + offset;
      return { current, next: current + minute };
    },
    [offset],
  );
  return useClockTime(clock, initialTime);
}
