import { useEffect, useEffectEvent, useMemo, useState } from "react";
import type { GameServer } from "@loomix/schema/game-servers";
import type { ActiveBoard, ActiveCropBoard, ItemOffers } from "@loomix/schema/market";
import { marketUrl, refreshOffers, useRefreshAvailableAt } from "./data";
import { offerCount, offerPrice, sortOffers, type SelectedItem } from "./format";
import {
  activeOffers,
  canAutoCheck,
  type currentMarketItem,
  retryTime,
  validItemResult,
} from "./validity";

// 明细仅在当前页面持有，跨物品共享的只有读取限流截止时间。
let readAfter = 0;

type RefreshAttempt = {
  version: string;
  stamp?: string;
  started: number;
  status: number;
};

// 以进入详情、打开弹窗或选中作物为一次检查。改筛选和后台换版都不重复消耗补采额度。
export function useItemRefresh(
  server: GameServer,
  item: SelectedItem,
  current: ReturnType<typeof currentMarketItem>,
  source: "detail" | "offers" = "detail",
) {
  const board = current?.board;
  const stamp = board?.checkedAt[item.id];
  // undefined 等待首次检查，null 表示检查过且无需请求。
  const [attempt, setAttempt] = useState<RefreshAttempt | null>();
  const waiting = !!current && attempt === undefined;
  const automatic = waiting && canAutoCheck(current, item.id, Date.now(), source);
  async function submit(auto: boolean) {
    if (!board?.canRefresh) return;
    const request = { version: board.version, stamp, started: performance.now(), status: 0 };
    setAttempt(request);
    const status = await refreshOffers(server, item, board, auto);
    setAttempt((latest) => (latest === request ? { ...request, status } : latest));
  }
  const check = useEffectEvent(() => {
    if (automatic) void submit(true);
    else setAttempt(null);
  });
  useEffect(() => {
    if (!waiting) return;
    if (!document.hidden) return check();
    const visible = () => {
      if (!document.hidden) check();
    };
    document.addEventListener("visibilitychange", visible);
    return () => document.removeEventListener("visibilitychange", visible);
  }, [waiting]);

  const latest = attempt?.version === board?.version ? attempt : undefined;
  const status = latest?.stamp === stamp ? latest?.status : undefined;
  return {
    pending: automatic || status === 0,
    started: latest?.started,
    error: board?.canRefresh && status && status >= 400 && status !== 409 ? status : undefined,
    submit: () => void submit(false),
  };
}

type OfferResult = {
  url: string;
  stamp: string;
  data?: ItemOffers;
  expires?: number;
  status: number;
};

function availableResult(url: string, stamp: string, page: ItemOffers, codes: boolean) {
  const now = Date.now();
  if (document.hidden || now >= Date.parse(page.endsAt)) return;
  const { offers, expires } = activeOffers(page, codes, now);
  return { url, stamp, status: 200, data: { ...page, offers }, expires };
}

function useOffers(
  url: string | undefined,
  deadline: string,
  codes: boolean,
  onMismatch: () => void,
  stamp = "",
) {
  const [value, setValue] = useState<OfferResult>();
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
  // 刷新时保留同一列表的已有报价。单独计时，确保重读期间到期的星空码也会消失。
  useEffect(() => {
    if (!value?.data || !value.expires) return;
    const { url, stamp, data, expires } = value;
    const timer = window.setTimeout(() => {
      const next = availableResult(url, stamp, data, codes);
      setValue((current) => (current === value ? next : current));
    }, expires - Date.now());
    return () => window.clearTimeout(timer);
  }, [value, codes]);
  useEffect(() => {
    if (!url) {
      setValue(undefined);
      return;
    }
    const end = Date.parse(deadline);
    let pending: AbortController | undefined;
    const clear = () => {
      pending?.abort();
      pending = undefined;
      setValue(undefined);
    };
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
        if (response.status === 409 || (data && !validItemResult(path, data, until, Date.now()))) {
          setValue({ url: path, stamp, status: 409 });
          onMismatch();
          return;
        }
        if (data) setValue(availableResult(path, stamp, data, codes));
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
    setValue((previous) =>
      previous?.url === url && previous.data?.endsAt === deadline && previous.data.offers.length
        ? previous
        : undefined,
    );
    visible();
    return () => {
      pending?.abort();
      document.removeEventListener("visibilitychange", visible);
      window.removeEventListener("pagehide", clear);
      window.removeEventListener("pageshow", visible);
    };
  }, [url, deadline, codes, onMismatch, attempt, stamp]);
  if (!value || value.url !== url || !(Date.parse(deadline) > Date.now())) return;
  if (value.data && value.data.endsAt !== deadline) return;
  const updating = value.stamp !== stamp;
  if (updating && !value.data?.offers.length) return;
  return { ...value, retry, limited, updating };
}

export type OfferSource = {
  server: GameServer;
  board: ActiveCropBoard | ActiveBoard;
  item: SelectedItem;
  mismatch: () => void;
};

export type OfferList = ReturnType<typeof useOfferList>;

export function useOfferList(
  { server, board, item, mismatch }: OfferSource,
  codes: boolean,
  ascending: boolean,
) {
  const params = new URLSearchParams({ version: board.version });
  if (codes) params.set("onlyWithCode", "true");
  const url = marketUrl(server, `${item.category}/${item.id}/offers?${params}`);
  const stamp = board.checkedAt[item.id];
  const availableAt = useRefreshAvailableAt(server, item, stamp);
  const until = board.endsAt;
  const quote = board.items.find((row) => row.itemId === item.id);
  const refresh = useItemRefresh(server, item, { board, quote }, "offers");
  // 空汇总先由补采确认，拿到报价再读明细，避免一次无效请求和空状态闪烁。
  const result = useOffers(quote ? url : undefined, until, codes, mismatch, stamp);
  const rows = result?.data?.offers;
  const offers = useMemo(
    () => rows && sortOffers(rows, item.category, ascending),
    [rows, item.category, ascending],
  );
  const best = ascending ? offers?.at(-1) : offers?.[0];
  return {
    board,
    item,
    codes,
    ascending,
    result,
    offers,
    until,
    key: url,
    availableAt,
    refresh,
    loading: quote ? !result : refresh.pending,
    count: offers?.length ?? offerCount(item.category, quote, codes, stamp),
    price: offers ? (best?.price ?? null) : offerPrice(quote, codes),
    hasOffers: !!quote,
  };
}
