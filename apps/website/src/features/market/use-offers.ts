import { useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import type { GameServer } from "@loomix/schema/game-servers";
import type {
  ActiveBoard,
  ActiveCropBoard,
  ItemOffers,
  RefreshedItem,
} from "@loomix/schema/market";
import { marketUrl, checkShopItem, publishShopItem } from "./data";
import { offerCount, offerPrice, sortOffers, type SelectedItem } from "./format";
import { activeOffers, retryTime, validItemResult } from "./validity";

// 明细仅在当前页面持有，跨物品共享的只有读取限流截止时间。
let readAfter = 0;

// 每次打开只查一次商店商品。切换筛选、排序和后台换版都只读明细。
function useShopCheck({ server, board, item }: OfferSource, url: string, codes: boolean) {
  const [status, setStatus] = useState<number | "reused">();
  const incoming = useRef<{ url: string; page: RefreshedItem } | null>(null);
  const check = useEffectEvent(async () => {
    const result = await checkShopItem(server, item, board, codes);
    if (typeof result === "number") {
      setStatus(result);
      return;
    }
    // 发布汇总前先交给本弹窗，关窗后完成的补采也应更新列表。
    incoming.current = { url, page: result };
    publishShopItem(result);
    // 服务端复用旧结果时单查时间不变，仍需用返回的明细替换在途读取。
    setStatus((result.checkedAt ?? "") === (board.checkedAt[item.id] ?? "") ? "reused" : 200);
  });
  const shop = item.category !== "crops";
  useEffect(() => {
    if (!shop) return;
    if (!document.hidden) {
      void check();
      return;
    }
    const visible = () => {
      if (document.hidden) return;
      document.removeEventListener("visibilitychange", visible);
      void check();
    };
    document.addEventListener("visibilitychange", visible);
    return () => document.removeEventListener("visibilitychange", visible);
  }, [shop]);
  return {
    status: !shop || status === "reused" ? 200 : status,
    incoming,
    reused: status === "reused",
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
  check: ReturnType<typeof useShopCheck>,
  stamp = "",
) {
  const { incoming, reused } = check;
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
    const refreshed = incoming.current;
    incoming.current = null;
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
    if (
      refreshed?.url === url &&
      refreshed.page.endsAt === deadline &&
      (refreshed.page.checkedAt ?? "") === stamp
    ) {
      setValue(availableResult(url, stamp, refreshed.page, codes));
    } else {
      setValue((previous) =>
        previous?.url === url && previous.data?.endsAt === deadline && previous.data.offers.length
          ? previous
          : undefined,
      );
      visible();
    }
    return () => {
      pending?.abort();
      document.removeEventListener("visibilitychange", visible);
      window.removeEventListener("pagehide", clear);
      window.removeEventListener("pageshow", visible);
    };
  }, [url, deadline, codes, onMismatch, attempt, stamp, incoming, reused]);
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
  const until = board.endsAt;
  const quote = board.items.find((row) => row.itemId === item.id);
  const check = useShopCheck({ server, board, item, mismatch }, url, codes);
  const { status } = check;
  const checking = status === undefined && board.canRefresh;
  const unavailable = !quote && item.category !== "crops" && !checking && status !== 200;
  // 空汇总只等待补采。已有报价时并行读取，补采明细到达后取消旧请求。
  const result = useOffers(quote ? url : undefined, until, codes, mismatch, check, stamp);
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
    checking,
    unavailable,
    loading: quote ? !result : checking,
    count: unavailable ? null : (offers?.length ?? offerCount(item.category, quote, codes, stamp)),
    price: offers ? (best?.price ?? null) : offerPrice(quote, codes),
    hasOffers: !!quote,
  };
}
