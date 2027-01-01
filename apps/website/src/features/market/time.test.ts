import { beforeEach, expect, test } from "vite-plus/test";
import { getLocale, overwriteGetLocale } from "@/paraglide/runtime.js";
import {
  hasSharedShopTime,
  lastSeenLabel,
  marketCountdown,
  marketTime,
  offerClock,
  updateLabel,
} from "./time";

beforeEach(() => {
  const original = getLocale;
  overwriteGetLocale(() => "zh-Hans");
  return () => overwriteGetLocale(original);
});

const now = Date.parse("2026-12-31T21:07:00+08:00");

test("商店看板只合并状态相同、同一分钟采集且同时上新的家具和服饰", () => {
  const board = {
    asOf: "2026-12-31T13:07:01.000Z",
    refreshEndAt: "2026-12-31T22:00:00.000Z",
    status: "fresh",
  } as const;
  expect(hasSharedShopTime(board, { ...board, asOf: "2026-12-31T13:07:59.000Z" })).toBe(true);
  expect(hasSharedShopTime(board, { ...board, asOf: "2026-12-31T13:08:00.000Z" })).toBe(false);
  expect(hasSharedShopTime(board, { ...board, refreshEndAt: null })).toBe(false);
  expect(hasSharedShopTime(board, { ...board, status: "delayed" })).toBe(false);
  expect(hasSharedShopTime(board, { ...board, asOf: null })).toBe(false);
  const missing = { ...board, asOf: null };
  expect(hasSharedShopTime(missing, missing)).toBe(false);
});

test("从实际采集时刻算满一分钟才改变更新时间，容忍设备时钟偏差", () => {
  const sampled = now + 23_456;
  expect(updateLabel(sampled, now)).toBe("刚刚更新");
  expect(updateLabel(sampled, sampled + 59_999)).toBe("刚刚更新");
  expect(updateLabel(sampled, sampled + 60_000)).toBe("1 分钟前更新");
  expect(updateLabel(sampled, sampled + 179_999)).toBe("2 分钟前更新");
});

test("报价按实际经过的整分和整小时显示，跨过午夜也不提前换成天数", () => {
  const ago = (elapsed: number) => lastSeenLabel(now - elapsed, now);
  expect(ago(-1)).toBe("刚刚");
  expect(ago(59_999)).toBe("刚刚");
  expect(ago(60_000)).toBe("1分钟前");
  expect(ago(3_599_999)).toBe("59分钟前");
  expect(ago(3_600_000)).toBe("1小时前");
  expect(ago(86_399_999)).toBe("23小时前");
  overwriteGetLocale(() => "fr");
  const relative = new Intl.RelativeTimeFormat("fr", { style: "short" });
  expect(ago(720_000)).toBe(relative.format(-12, "minute"));
  expect(ago(7_200_000)).toBe(relative.format(-2, "hour"));
});

test("菜市与商店分别显示调价和上新，跨年仍按服务器日期标明明日", () => {
  expect(marketCountdown("cn", "crops", Date.parse("2027-01-01T12:00:00+08:00"), now)).toBe(
    "明日 12:00 调价（14 小时 53 分钟后）",
  );
  expect(marketCountdown("asia", "shop", Date.parse("2027-01-01T06:00:00+08:00"), now)).toBe(
    "明日 06:00 上新（8 小时 53 分钟后）",
  );
});

test("整表在各次采集分别满分钟和小时的时刻更新，跨服务器午夜重算日期", () => {
  const first = Date.parse("2027-01-01T14:44:39.406+08:00");
  const second = Date.parse("2027-01-01T14:45:00.000+08:00");
  const times = [first, second];
  expect(offerClock(times, first + 59_999)).toEqual({ current: second, next: first + 60_000 });
  const tick = offerClock(times, first + 60_000);
  expect(tick.next).toBe(second + 60_000);
  expect(times.map((seen) => lastSeenLabel(seen, tick.current))).toEqual(["1分钟前", "刚刚"]);
  expect(offerClock(times, first + 3_600_000)).toEqual({
    current: first + 3_600_000,
    next: second + 3_600_000,
  });
  const midnight = Date.parse("2027-01-02T00:00:00+08:00");
  expect(offerClock(times, midnight - 1).next).toBe(midnight);
  expect(marketTime("cn", first, offerClock(times, midnight).current)).toBe("昨日 14:44");
  expect(offerClock([Number.NaN, first], first - 500).next).toBe(first + 60_000);
});

test("准确采集时刻、昨日和明日均按区服时区确定", () => {
  const end = Date.parse("2026-12-31T19:00:00Z");
  expect(marketCountdown("cn", "crops", end, now)).toBe("明日 03:00 调价（5 小时 53 分钟后）");
  expect(marketCountdown("europe", "crops", end, now)).toBe("20:00 调价（5 小时 53 分钟后）");
  expect(marketTime("america", end, now)).toBe("14:00");
  expect(marketTime("cn", now, end)).toBe("昨日 21:07");
  expect(marketTime("europe", now, end)).toBe("14:07");
  expect(marketTime("tw-hk-mo", Date.parse("2026-12-31T16:00:00Z"), end)).toBe("00:00");
});

test("剩余时间向上取整，整小时省略分钟，到期或缺少截止时间时隐藏倒计时", () => {
  const end = Date.parse("2026-12-31T12:00:00+08:00");
  const remaining = (ms: number) => marketCountdown("cn", "crops", end, end - ms);
  expect(remaining(3_600_000)).toBe("12:00 调价（1 小时后）");
  expect(remaining(420_001)).toBe("12:00 调价（8 分钟后）");
  expect(remaining(1)).toBe("12:00 调价（1 分钟后）");
  expect(remaining(0)).toBeUndefined();
  expect(remaining(-1)).toBeUndefined();
  expect(marketCountdown("cn", "shop", NaN, now)).toBeUndefined();
});
