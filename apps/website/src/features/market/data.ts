import { useSyncExternalStore } from "react";
import { useHydrated } from "@tanstack/react-router";
import {
  updateOverview,
  boardTiming,
  delayedOverview,
  mergeOverview,
  retryTime,
  validItemResult,
} from "./validity";
import { useGameServer } from "@/features/game-server/use-game-server";
import { gameServers, type GameServer } from "@loomix/schema/game-servers";
import type { SelectedItem } from "./format";
import {
  marketPrefix,
  limitScopeHeader,
  refreshGatewayTimeout,
  refreshCooldown,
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

type RefreshItem = Pick<SelectedItem, "category" | "id">;
// 详情页和弹窗共享匿名请求和等待时间，平台与单品冷却不能冻结其他区服。
const limits = new Map<string, number>();
const limitListeners = new Set<() => void>();
const inFlight = new Map<string, Promise<number>>();

function itemKey(server: GameServer, item: RefreshItem) {
  return marketUrl(server, `${item.category}/${item.id}`);
}

export function refreshAvailableAt(server: GameServer, item: RefreshItem, checkedAt?: string) {
  return Math.max(
    limits.get("ip") ?? 0,
    limits.get(gameServers[server].region) ?? 0,
    limits.get(itemKey(server, item)) ?? 0,
    checkedAt ? Date.parse(checkedAt) + refreshCooldown : 0,
  );
}

function subscribeLimit(update: () => void) {
  limitListeners.add(update);
  return () => limitListeners.delete(update);
}

// 限流不会更新物品的 checkedAt。切换物品后才返回的限流也要让当前按钮进入冷却。
export function useRefreshAvailableAt(server: GameServer, item: RefreshItem, checkedAt?: string) {
  return useSyncExternalStore(subscribeLimit, () => refreshAvailableAt(server, item, checkedAt));
}

export function refreshOffers(
  server: GameServer,
  item: RefreshItem,
  board: ActiveBoard,
  automatic: boolean,
) {
  if (!board.canRefresh) return Promise.resolve(503);
  const url = itemKey(server, item) + "/refresh?version=" + board.version;
  const running = inFlight.get(url);
  if (running) return running;
  if (Date.now() >= Date.parse(board.endsAt)) return Promise.resolve(409);
  if (Date.now() < refreshAvailableAt(server, item)) return Promise.resolve(429);
  const store = stores.get(marketUrl(server, item.category === "crops" ? "crops" : "shop"));
  async function run() {
    try {
      const result = await submitRefresh(url, board.endsAt, automatic, server, item);
      if (typeof result !== "number") {
        store?.update(result);
        return 200;
      }
      if (result === 409) store?.mismatch();
      // 旧汇总仍可能允许补采，绕过缓存核对状态，保留当前有效报价。
      if (result === 503) store?.revalidate();
      return result;
    } finally {
      inFlight.delete(url);
    }
  }
  const task = run();
  inFlight.set(url, task);
  return task;
}

async function submitRefresh(
  url: string,
  deadline: string,
  automatic: boolean,
  server: GameServer,
  item: RefreshItem,
) {
  try {
    const response = await fetch(url + (automatic ? "&automatic=true" : ""), {
      method: "POST",
      cache: "no-store",
      signal: AbortSignal.timeout(refreshGatewayTimeout + 2000),
    });
    if (response.status === 429) {
      const now = Date.now();
      for (const [key, until] of limits) if (until <= now) limits.delete(key);
      const scope = response.headers.get(limitScopeHeader);
      const key =
        scope === "ip"
          ? "ip"
          : scope === "platform"
            ? gameServers[server].region
            : itemKey(server, item);
      const retry = retryTime(response, now);
      const until =
        scope === "ip" || scope === "platform" ? retry : Math.min(retry, Date.parse(deadline));
      limits.set(key, Math.max(limits.get(key) ?? 0, until));
      for (const update of limitListeners) update();
    }
    if (!response.ok) return response.status;
    const result = (await response.json()) as RefreshedItem;
    if (!validItemResult(url, result, deadline, Date.now())) return 409;
    return result;
  } catch {
    return 503;
  }
}
