import { useSyncExternalStore } from "react";
import { beijingDay } from "./birthday-calendar";

function subscribe(update: () => void) {
  let timer: ReturnType<typeof setTimeout>;
  function schedule() {
    clearTimeout(timer);
    const now = Date.now();
    const tomorrow = beijingDay(now).add({ days: 1 });
    timer = setTimeout(refresh, tomorrow.epochMilliseconds - now);
  }
  function refresh() {
    schedule();
    update();
  }
  schedule();
  document.addEventListener("visibilitychange", refresh);
  return () => {
    clearTimeout(timer);
    document.removeEventListener("visibilitychange", refresh);
  };
}

const getSnapshot = () => beijingDay(Date.now()).epochMilliseconds;

export function useBeijingDay(initialTime: number) {
  const time = useSyncExternalStore(
    subscribe,
    getSnapshot,
    () => beijingDay(initialTime).epochMilliseconds,
  );
  return beijingDay(time);
}
