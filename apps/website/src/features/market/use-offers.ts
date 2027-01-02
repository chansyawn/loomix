import { useEffect, useEffectEvent, useMemo, useState } from "react";
import type { GameServer } from "@loomix/schema/game-servers";
import type { ActiveBoard, ActiveCropBoard, ItemOffers } from "@loomix/schema/market";
import { marketUrl, checkShopItem } from "./data";
import { offerCount, offerPrice, sortOffers, type SelectedItem } from "./format";
import { activeOffers, retryTime, validItemResult } from "./validity";

// 明细仅在当前页面持有，跨物品共享的只有读取限流截止时间。
let readAfter = 0;

// 每次打开只查一次商店商品。切换筛选、排序和后台换版都只读明细。
function useShopCheck({ server, board, item }: OfferSource) {
  const [status, setStatus] = useState<number>();
  const check = useEffectEvent(async () => {
    setStatus(await checkShopItem(server, item, board));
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
  return shop ? status : 200;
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
  const until = board.endsAt;
  const quote = board.items.find((row) => row.itemId === item.id);
  const status = useShopCheck({ server, board, item, mismatch });
  const checking = status === undefined && board.canRefresh;
  const unavailable = !quote && item.category !== "crops" && !checking && status !== 200;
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
    checking,
    unavailable,
    loading: quote ? !result : checking,
    count: unavailable ? null : (offers?.length ?? offerCount(item.category, quote, codes, stamp)),
    price: offers ? (best?.price ?? null) : offerPrice(quote, codes),
    hasOffers: !!quote,
  };
}
