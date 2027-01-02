import { useSyncExternalStore } from "react";
import { useHydrated } from "@tanstack/react-router";
import {
  updateOverview,
  boardTiming,
  delayedOverview,
  mergeOverview,
  validItemResult,
} from "./validity";
import { useGameServer } from "@/features/game-server/use-game-server";
import type { GameServer } from "@loomix/schema/game-servers";
import type { SelectedItem } from "./format";
import {
  marketPrefix,
  needsShopCheck,
  refreshGatewayTimeout,
  type CropOverview,
  type RefreshedItem,
  hasMarketData,
  type ActiveBoard,
  type MarketBoard,
  type ShopOverview,
} from "@loomix/schema/market";

type ResultMap = { crops: CropOverview; shop: ShopOverview };
type Board = keyof ResultMap;
type Result<K extends Board = Board> = ResultMap[K] | null | undefined;

export function marketUrl(server: GameServer, path: string) {
  return marketPrefix + server + "/" + path;
}

function boardsOf(data: ResultMap[Board]): MarketBoard[] {
  return "crops" in data ? [data.crops] : [data.clothing, data.furniture];
}

function createStore(server: GameServer, kind: Board) {
  const listeners = new Set<() => void>();
  let state: Result;
  let refreshAt = 0;
  let expires = 0;
  let timeout: number | undefined;
  let pending = false;
  let bypass = false;
  let attempt = 0;
  let rejectedVersion: string | undefined;

  function publish(next: Result) {
    state = next;
    for (const update of listeners) update();
  }
  function schedule() {
    window.clearTimeout(timeout);
    if (!listeners.size || document.hidden) return;
    timeout = window.setTimeout(tick, Math.max(1, refreshAt - Date.now()));
  }
  async function refresh(force = false) {
    if (pending) {
      if (force) bypass = true;
      return;
    }
    pending = true;
    try {
      const response = await fetch(marketUrl(server, kind), {
        cache: force ? "reload" : "default",
        headers: force ? { "Cache-Control": "no-cache" } : undefined,
        signal: AbortSignal.timeout(10_000),
      });
      if (bypass) return;
      if (response.status === 403) {
        expires = Infinity;
        refreshAt = Date.now() + 60_000;
        publish(null);
        return;
      }
      if (!response.ok) throw new Error();
      const data = (await response.json()) as ResultMap[Board];
      // 补采或版本冲突已要求重新读取，忽略此前发出的旧汇总。
      if (bypass) return;
      if (data.server !== server || (kind === "crops") !== "crops" in data) throw new Error();
      const now = Date.now();
      const timing = boardTiming(boardsOf(data), now, attempt);
      attempt = timing.attempt;
      expires = timing.expires;
      refreshAt = timing.refreshAt;
      publish(mergeOverview(state, data));
    } catch {
      if (bypass) return;
      const now = Date.now();
      const fallback = state ? delayedOverview(state, now) : null;
      expires = fallback ? boardTiming(boardsOf(fallback), now).expires : Infinity;
      refreshAt = Math.min(expires, now + 30_000);
      publish(fallback);
    } finally {
      pending = false;
      if (bypass) {
        bypass = false;
        void refresh(true);
      } else schedule();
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
  function reload() {
    publish(undefined);
    void refresh(true);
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
    update: (result: RefreshedItem) => {
      if (!state || expires <= Date.now()) return;
      const next = updateOverview(state, result);
      if (!next) return;
      if (pending) bypass = true;
      publish(next);
    },
    reload,
    revalidate: () => void refresh(true),
    mismatch: () => {
      if (!state) return;
      const versionOf = (board: MarketBoard) => (hasMarketData(board) ? board.version : "");
      const version =
        "crops" in state
          ? versionOf(state.crops)
          : versionOf(state.furniture) + "/" + versionOf(state.clothing);
      if (!version || version === rejectedVersion) return;
      rejectedVersion = version;
      reload();
    },
  };
}

// 每服只共享匿名板块。含身份的页面永不进入此缓存。
const stores = new Map<string, ReturnType<typeof createStore>>();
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
  ) as Result<K>;
  return {
    server,
    data: result ?? undefined,
    loading: result === undefined,
    reload: store.reload,
    mismatch: store.mismatch,
  };
}
export type MarketData<K extends Board> = ReturnType<typeof useMarketBoard<K>>;

// 仅分享弹窗发起单查，服务端决定是否复用。相同请求共享一次结果。
const inFlight = new Map<string, Promise<number | RefreshedItem>>();

export function checkShopItem(
  server: GameServer,
  item: Pick<SelectedItem, "category" | "id">,
  board: ActiveBoard,
  codes = false,
) {
  const now = Date.now();
  if (now >= Date.parse(board.endsAt)) return Promise.resolve(409);
  if (item.category === "crops") return Promise.resolve(503);
  const quote = board.items.find((row) => row.itemId === item.id);
  if (!needsShopCheck(board.checkedAt[item.id], now, quote)) return Promise.resolve(200);
  if (!board.canRefresh) return Promise.resolve(503);
  const url = marketUrl(
    server,
    `${item.category}/${item.id}/refresh?version=${board.version}${codes ? "&onlyWithCode=true" : ""}`,
  );
  const running = inFlight.get(url);
  if (running) return running;
  const store = stores.get(marketUrl(server, "shop"));
  async function run() {
    try {
      const response = await fetch(url, {
        method: "POST",
        cache: "no-store",
        signal: AbortSignal.timeout(refreshGatewayTimeout + 2000),
      });
      if (response.status === 503) store?.revalidate();
      if (response.status === 409) store?.mismatch();
      if (!response.ok) return response.status;
      const result = (await response.json()) as RefreshedItem;
      if (!validItemResult(url, result, board.endsAt, Date.now())) {
        store?.mismatch();
        return 409;
      }
      return result;
    } catch {
      return 503;
    }
  }
  const task = run().finally(() => inFlight.delete(url));
  inFlight.set(url, task);
  return task;
}

export function publishShopItem(result: RefreshedItem) {
  stores.get(marketUrl(result.server, "shop"))?.update(result);
}
