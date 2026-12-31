import { beforeEach, expect, test } from "vite-plus/test";
import { getLocale, overwriteGetLocale } from "@/paraglide/runtime.js";
import { hasSharedShopTime, marketCountdown, marketTime, updateLabel } from "./time";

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

test("菜市与商店分别显示调价和上新，跨年仍按服务器日期标明明日", () => {
  expect(marketCountdown("cn", "crops", Date.parse("2027-01-01T12:00:00+08:00"), now)).toEqual({
    label: "14 小时 53 分钟后调价",
    exact: "明日 12:00 调价",
  });
  expect(marketCountdown("asia", "shop", Date.parse("2027-01-01T06:00:00+08:00"), now)).toEqual({
    label: "8 小时 53 分钟后上新",
    exact: "明日 06:00 上新",
  });
});

test("切服后倒计时取同一时间差，时刻和是否跨日由所选区服决定", () => {
  const end = Date.parse("2026-12-31T19:00:00Z");
  expect(marketCountdown("cn", "crops", end, now)).toEqual({
    label: "5 小时 53 分钟后调价",
    exact: "明日 03:00 调价",
  });
  expect(marketCountdown("europe", "crops", end, now)).toEqual({
    label: "5 小时 53 分钟后调价",
    exact: "20:00 调价",
  });
  expect(marketTime("america", end)).toBe("14:00");
  expect(marketTime("tw-hk-mo", Date.parse("2026-12-31T16:00:00Z"))).toBe("00:00");
});

test("剩余时间向上取整，整小时省略分钟，到期或缺少截止时间时隐藏倒计时", () => {
  const end = Date.parse("2026-12-31T12:00:00+08:00");
  const remaining = (ms: number) => marketCountdown("cn", "crops", end, end - ms);
  expect(remaining(3_600_000)?.label).toBe("1 小时后调价");
  expect(remaining(420_001)).toEqual({ label: "8 分钟后调价", exact: "12:00 调价" });
  expect(remaining(1)?.label).toBe("1 分钟后调价");
  expect(remaining(0)).toBeUndefined();
  expect(remaining(-1)).toBeUndefined();
  expect(marketCountdown("cn", "shop", NaN, now)).toBeUndefined();
});
