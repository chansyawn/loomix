import { useCallback, useSyncExternalStore } from "react";

const minute = 60_000;

function subscribe(update: () => void, offset: number) {
  let timer: ReturnType<typeof setTimeout>;
  function schedule() {
    clearTimeout(timer);
    if (!document.hidden) timer = setTimeout(refresh, minute - ((Date.now() - offset) % minute));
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

// 时钟按整分走，经过时间和倒计时则从对应事件发生的秒数起算。
export function useMinuteTime({
  initialTime,
  anchor = 0,
}: { initialTime?: number; anchor?: number } = {}) {
  const offset = Number.isFinite(anchor) ? anchor % minute : 0;
  const listen = useCallback((update: () => void) => subscribe(update, offset), [offset]);
  return useSyncExternalStore(
    listen,
    () => Math.floor((Date.now() - offset) / minute) * minute + offset,
    initialTime === undefined ? undefined : () => initialTime,
  );
}
