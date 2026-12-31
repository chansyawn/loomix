import { useEffect, useState, useSyncExternalStore } from "react";
import { useHydrated } from "@tanstack/react-router";
import { boardTiming, retryTime, validOfferPage } from "./validity";
import { useGameServer } from "@/features/game-server/use-game-server";
import type { GameServer } from "@loomix/schema/game-servers";
import {
  marketPrefix,
  type CropOverview,
  type CropQuotes,
  type ItemOffers,
  type ShopOverview,
} from "@loomix/schema/market";

type Board = "crops" | "shop";
type ResultMap = { crops: CropOverview; shop: ShopOverview };
type Result<T> = { data: T; demo: boolean } | null | undefined;
export function marketUrl(server: GameServer, path: string) {
  return marketPrefix + server + "/" + path;
}

function createStore<T extends CropOverview | ShopOverview>(server: GameServer, kind: Board) {
  const listeners = new Set<() => void>();
  let state: Result<T>;
  let refreshAt = 0;
  let expires = 0;
  let timeout: number | undefined;
  let pending = false;
  let rejectedVersion: string | undefined;

  function publish(next: Result<T>) {
    state = next;
    for (const update of listeners) update();
  }
  function schedule() {
    window.clearTimeout(timeout);
    if (!listeners.size || document.hidden) return;
    timeout = window.setTimeout(tick, Math.max(1, refreshAt - Date.now()));
  }
  async function refresh(force = false) {
    if (pending) return;
    pending = true;
    try {
      const response = await fetch(marketUrl(server, kind), {
        cache: force ? "reload" : "default",
        headers: force ? { "Cache-Control": "no-cache" } : undefined,
        signal: AbortSignal.timeout(10_000),
      });
      if (!response.ok) throw new Error();
      const data = (await response.json()) as T;
      if (data.server !== server || (kind === "crops") !== "crops" in data) throw new Error();
      const boards = "crops" in data ? [data.crops] : [data.clothing, data.furniture];
      const now = Date.now();
      const timing = boardTiming(boards, now, expires > 0 && now >= expires);
      expires = timing.expires;
      refreshAt = timing.refreshAt;
      publish({ data, demo: response.headers.get("X-Loomix-Sample") === "demo" });
    } catch {
      refreshAt = Date.now() + 30_000;
      expires = Infinity;
      publish(null);
    } finally {
      pending = false;
      schedule();
    }
  }
  function tick() {
    if (Date.now() >= expires) publish(undefined);
    if (document.hidden) {
      window.clearTimeout(timeout);
      return;
    }
    if (Date.now() >= refreshAt) void refresh();
    else schedule();
  }
  return {
    read: () => (Date.now() >= expires ? undefined : state),
    subscribe: (update: () => void) => {
      listeners.add(update);
      if (listeners.size === 1) {
        document.addEventListener("visibilitychange", tick);
        window.addEventListener("pageshow", tick);
        tick();
      }
      return () => {
        listeners.delete(update);
        if (!listeners.size) {
          window.clearTimeout(timeout);
          document.removeEventListener("visibilitychange", tick);
          window.removeEventListener("pageshow", tick);
          if (Date.now() >= expires) state = undefined;
        }
      };
    },
    reload: () => void refresh(true),
    mismatch: () => {
      if (!state) return;
      const { data } = state;
      const version =
        "crops" in data ? data.crops.version : data.furniture.version + "/" + data.clothing.version;
      if (!version || version === rejectedVersion) return;
      rejectedVersion = version;
      publish(undefined);
      void refresh(true);
    },
  };
}

// 每服只共享匿名板块。含身份的页面永不进入此缓存。
const stores = new Map<string, ReturnType<typeof createStore<CropOverview | ShopOverview>>>();
const serverSnapshot = () => undefined;
const disabledSubscribe = () => () => {};
export function useMarketBoard<K extends Board>(kind: K, enabled = true) {
  const server = useGameServer();
  const hydrated = useHydrated();
  const active = enabled && hydrated;
  const key = marketUrl(server, kind);
  if (!stores.has(key)) stores.set(key, createStore(server, kind));
  const store = stores.get(key)!;
  const result = useSyncExternalStore(
    active ? store.subscribe : disabledSubscribe,
    active ? store.read : serverSnapshot,
    serverSnapshot,
  ) as Result<ResultMap[K]>;
  return {
    server,
    data: result?.data,
    loading: result === undefined,
    demo: result?.demo ?? false,
    reload: store.reload,
    mismatch: store.mismatch,
  };
}
export type MarketData<K extends Board> = ReturnType<typeof useMarketBoard<K>>;

// 只保留限流截止时间。禁用、换页、切服或隐藏时立刻放弃旧请求与身份数据。
let readAfter = 0;
let lookupAfter = 0;
export async function requestLookup(url: string, deadline: string) {
  if (Date.now() >= Date.parse(deadline)) return 409;
  if (Date.now() < lookupAfter) return 429;
  const response = await fetch(url, {
    method: "POST",
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  if (response.status === 429) lookupAfter = retryTime(response, Date.now());
  return response.status;
}
export function useOffers<T extends ItemOffers | CropQuotes>(
  url: string | null,
  deadline: string | null,
  onMismatch: () => void,
) {
  const [value, setValue] = useState<{ url: string; data?: T; status: number }>();
  const [attempt, setAttempt] = useState(0);
  const [limited, setLimited] = useState(false);
  useEffect(() => {
    const delay = readAfter - Date.now();
    if (value?.status !== 429 || delay <= 0) {
      setLimited(false);
      return;
    }
    setLimited(true);
    const timer = window.setTimeout(() => setLimited(false), delay);
    return () => window.clearTimeout(timer);
  }, [value]);
  function retry() {
    if (Date.now() < readAfter) return;
    setValue(undefined);
    setAttempt((i) => i + 1);
  }
  useEffect(() => {
    if (!url || !deadline) return;
    const end = Date.parse(deadline);
    let pending: AbortController | undefined;
    const clear = () => {
      pending?.abort();
      pending = undefined;
      setValue(undefined);
    };
    const timer = window.setTimeout(clear, Math.max(0, end - Date.now()));
    async function read(path: string, until: string, signal: AbortSignal) {
      if (Date.now() < readAfter) {
        setValue({ url: path, status: 429 });
        return;
      }
      try {
        const response = await fetch(path, {
          cache: "no-store",
          signal: AbortSignal.any([signal, AbortSignal.timeout(10_000)]),
        });
        if (signal.aborted) return;
        const data = response.ok ? ((await response.json()) as T) : undefined;
        if (signal.aborted) return;
        if (response.status === 429) readAfter = retryTime(response, Date.now());
        if (response.status === 409 || (data && !validOfferPage(path, data, until, Date.now()))) {
          setValue({ url: path, status: 409 });
          onMismatch();
          return;
        }
        setValue({ url: path, status: response.status, data });
      } catch {
        if (!signal.aborted) setValue({ url: path, status: 503 });
      }
    }
    const visible = () => {
      if (document.hidden) {
        clear();
        return;
      }
      if (!(Date.now() < end)) {
        clear();
        onMismatch();
        return;
      }
      if (pending) return;
      pending = new AbortController();
      void read(url, deadline, pending.signal);
    };
    document.addEventListener("visibilitychange", visible);
    window.addEventListener("pagehide", clear);
    window.addEventListener("pageshow", visible);
    visible();
    return () => {
      pending?.abort();
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", visible);
      window.removeEventListener("pagehide", clear);
      window.removeEventListener("pageshow", visible);
    };
  }, [url, deadline, onMismatch, attempt]);
  return value?.url === url && deadline && Date.parse(deadline) > Date.now()
    ? { ...value, retry, limited }
    : undefined;
}
