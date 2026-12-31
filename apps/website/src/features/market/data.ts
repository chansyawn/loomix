import { useEffect, useState, useSyncExternalStore } from "react";
import { useHydrated } from "@tanstack/react-router";
import { activeOffers, updateOverview, boardTiming, retryTime, validOfferPage } from "./validity";
import { useGameServer } from "@/features/game-server/use-game-server";
import type { GameServer } from "@loomix/schema/game-servers";
import { cropSummary, sortCropOffers, type SelectedItem } from "./format";
import {
  marketPrefix,
  type CropOverview,
  type RefreshedOffers,
  type ItemOffers,
  type CropBoard,
  type ShopBoard,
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
  let bypass = false;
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
      if (!response.ok) throw new Error();
      const data = (await response.json()) as T;
      // 补采或版本冲突已要求重新读取，忽略此前发出的旧汇总。
      if (bypass) return;
      if (data.server !== server || (kind === "crops") !== "crops" in data) throw new Error();
      const boards = "crops" in data ? [data.crops] : [data.clothing, data.furniture];
      const now = Date.now();
      const timing = boardTiming(boards, now, expires > 0 && now >= expires);
      expires = timing.expires;
      refreshAt = timing.refreshAt;
      publish({ data, demo: response.headers.get("X-Loomix-Sample") === "demo" });
    } catch {
      if (bypass) return;
      refreshAt = Date.now() + 30_000;
      expires = Infinity;
      publish(null);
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
    update: (page: RefreshedOffers) => {
      if (!state || expires <= Date.now()) return;
      const next = updateOverview(state.data, page);
      if (!next) return;
      if (pending) bypass = true;
      publish({ ...state, data: next as T });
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

// 只保留限流截止时间。换物品、切服或隐藏时立刻放弃旧请求与身份数据。
let readAfter = 0;
let refreshAfter = 0;
const inFlight = new Map<string, Promise<number>>();

export function refreshOffers(url: string, deadline: string, automatic: boolean) {
  const running = inFlight.get(url);
  if (running) return running;
  const task = submitRefresh(url, deadline, automatic).finally(() => inFlight.delete(url));
  inFlight.set(url, task);
  return task;
}

async function submitRefresh(url: string, deadline: string, automatic: boolean) {
  if (Date.now() >= Date.parse(deadline)) return 409;
  if (Date.now() < refreshAfter) return 429;
  try {
    const response = await fetch(url + (automatic ? "&ifEmpty=true" : ""), {
      method: "POST",
      cache: "no-store",
      signal: AbortSignal.timeout(37_000),
    });
    if (response.status === 429) refreshAfter = retryTime(response, Date.now());
    if (!response.ok) return response.status;
    const page = (await response.json()) as RefreshedOffers;
    if (!validOfferPage(url, page, deadline, Date.now())) return 409;
    const kind = page.category === "crops" ? "crops" : "shop";
    stores.get(marketUrl(page.server, kind))?.update(page);
    return 200;
  } catch {
    return 503;
  }
}

function useOffers(
  url: string,
  deadline: string,
  codes: boolean,
  onMismatch: () => void,
  stamp = "",
) {
  const [value, setValue] = useState<{
    url: string;
    stamp: string;
    data?: ItemOffers;
    status: number;
  }>();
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
    const end = Date.parse(deadline);
    let pending: AbortController | undefined;
    let expiry: number | undefined;
    const clear = () => {
      pending?.abort();
      pending = undefined;
      window.clearTimeout(expiry);
      setValue(undefined);
    };
    function publish(page: ItemOffers) {
      const now = Date.now();
      if (document.hidden || now >= end) return clear();
      const { offers, expires } = activeOffers(page, codes, now);
      const data = { ...page, offers, matchedPublisherCount: offers.length };
      setValue({ url, stamp, status: 200, data });
      expiry = window.setTimeout(expires < end ? () => publish(data) : clear, expires - now);
    }
    async function read(path: string, until: string, signal: AbortSignal) {
      if (Date.now() < readAfter) {
        setValue({ url: path, stamp, status: 429 });
        return;
      }
      try {
        const response = await fetch(path, {
          cache: "no-store",
          signal: AbortSignal.any([signal, AbortSignal.timeout(10_000)]),
        });
        if (signal.aborted) return;
        const data = response.ok ? ((await response.json()) as ItemOffers) : undefined;
        if (signal.aborted) return;
        if (response.status === 429) readAfter = retryTime(response, Date.now());
        if (response.status === 409 || (data && !validOfferPage(path, data, until, Date.now()))) {
          setValue({ url: path, stamp, status: 409 });
          onMismatch();
          return;
        }
        if (data) publish(data);
        else setValue({ url: path, stamp, status: response.status });
      } catch {
        if (!signal.aborted) setValue({ url: path, stamp, status: 503 });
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
    setValue(undefined);
    visible();
    return () => {
      pending?.abort();
      window.clearTimeout(expiry);
      document.removeEventListener("visibilitychange", visible);
      window.removeEventListener("pagehide", clear);
      window.removeEventListener("pageshow", visible);
    };
  }, [url, deadline, codes, onMismatch, attempt, stamp]);
  return value?.url === url &&
    value.stamp === stamp &&
    deadline &&
    Date.parse(deadline) > Date.now()
    ? { ...value, retry, limited }
    : undefined;
}

export type OfferSource = {
  server: GameServer;
  board: CropBoard | ShopBoard;
  item: SelectedItem;
  mismatch: () => void;
};

export function useOfferList(
  { server, board, item, mismatch }: OfferSource,
  codes: boolean,
  ascending: boolean,
) {
  const params = new URLSearchParams({
    version: board.version!,
    all: "true",
    onlyWithCode: String(codes),
  });
  const url = marketUrl(server, `${item.category}/${item.id}/offers?${params}`);
  const stamp = board.checkedAt[item.id];
  const result = useOffers(url, board.contactUntil!, codes, mismatch, stamp);
  const quote = board.items.find((row) => row.itemId === item.id);
  const rows = result?.data?.offers;
  const crop = item.category === "crops";
  const offers = crop && rows ? sortCropOffers(rows, ascending) : rows;
  const summary = cropSummary(quote && "maxPriceWithCode" in quote ? quote : undefined, codes);
  const count = (codes ? quote?.withCodeCount : quote?.publisherCount) ?? 0;
  const best = ascending ? offers?.at(-1) : offers?.[0];
  return {
    item,
    codes,
    ascending,
    result,
    offers,
    key: url + "/" + (stamp ?? ""),
    count: offers?.length ?? count,
    price: offers ? (best?.price ?? null) : summary.price,
    hasOffers: !!quote,
  };
}
