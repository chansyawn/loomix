import { useSyncExternalStore } from "react";
import type { GameServer } from "@/features/game-server/servers";
import { serverClock } from "./server-clock";

const minute = 60_000;

function subscribe(update: () => void) {
  let timer: ReturnType<typeof setTimeout>;
  function schedule() {
    clearTimeout(timer);
    if (!document.hidden) timer = setTimeout(refresh, minute - (Date.now() % minute));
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

const getSnapshot = () => Math.floor(Date.now() / minute);

export function useServerClock(server: GameServer, initialTime: number) {
  const currentMinute = useSyncExternalStore(subscribe, getSnapshot, () =>
    Math.floor(initialTime / minute),
  );
  return serverClock(server, currentMinute * minute);
}
