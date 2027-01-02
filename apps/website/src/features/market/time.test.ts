import { beforeEach, expect, test } from "vite-plus/test";
import { getLocale, overwriteGetLocale } from "@/paraglide/runtime.js";
import {
  hasSharedShopStatus,
  marketCountdown,
  marketTimes,
  marketWarning,
  updateLabel,
} from "./time";

beforeEach(() => {
  const original = getLocale;
  overwriteGetLocale(() => "zh-Hans");
  return () => overwriteGetLocale(original);
});

const now = Date.parse("2026-12-31T21:07:00+08:00");

const board = {
  updatedAt: "2026-12-31T13:07:01.000Z",
  endsAt: "2026-12-31T22:00:00.000Z",
  canRefresh: true,
  version: "v",
  status: "fresh" as const,
  checkedAt: {},
  items: [],
};
const unavailable = { status: "unavailable" } as const;

test("商店看板按采集分钟、上新时间和补采能力合并状态，两类都没有本轮行情时共用一次提示", () => {
  expect(hasSharedShopStatus(board, { ...board, updatedAt: "2026-12-31T13:07:59.000Z" })).toBe(
    true,
  );
  expect(hasSharedShopStatus(board, { ...board, updatedAt: "2026-12-31T13:08:00.000Z" })).toBe(
    false,
  );
  expect(hasSharedShopStatus(board, { ...board, endsAt: "2027-01-01T22:00:00.000Z" })).toBe(false);
  expect(hasSharedShopStatus(board, { ...board, status: "delayed" })).toBe(false);
  expect(hasSharedShopStatus(board, { ...board, canRefresh: false })).toBe(false);
  expect(hasSharedShopStatus(board, unavailable)).toBe(false);
  expect(hasSharedShopStatus(unavailable, unavailable)).toBe(true);
  const missing = { status: "unsupported" } as const;
  expect(hasSharedShopStatus(missing, missing)).toBe(true);
  expect(hasSharedShopStatus(missing, unavailable)).toBe(false);
});

test("区分普通延迟、更新暂停、本轮未更新和区服未支持", () => {
  expect(marketWarning(board)).toBeUndefined();
  expect(marketWarning({ ...board, status: "delayed" })).toBe("更新延迟");
  for (const status of ["fresh", "delayed"] as const)
    expect(marketWarning({ ...board, status, canRefresh: false })).toBe("行情更新暂停");
  expect(marketWarning(unavailable)).toBe("暂时无法查询，请稍后再试");
  expect(marketWarning({ status: "pending" })).toBe("正在获取本轮行情");
  expect(marketWarning({ status: "unsupported" })).toBe("当前区服暂不可用");
});

test("从实际采集时刻算满一分钟才改变更新时间，容忍设备时钟偏差", () => {
  const sampled = now + 23_456;
  expect(updateLabel(sampled, now)).toBe("刚刚更新");
  expect(updateLabel(sampled, sampled + 59_999)).toBe("刚刚更新");
  expect(updateLabel(sampled, sampled + 60_000)).toBe("1 分钟前更新");
  expect(updateLabel(sampled, sampled + 179_999)).toBe("2 分钟前更新");
});

test("调价和上新优先显示倒计时，分钟向上取整，截止后隐藏", () => {
  const end = Date.parse("2027-01-01T12:00:00+08:00");
  expect(marketCountdown("crops", end, now)).toBe("14 小时 53 分钟后调价");
  expect(marketCountdown("shop", end, end - 3_600_000)).toBe("1 小时后上新");
  expect(marketCountdown("crops", end, end - 420_001)).toBe("8 分钟后调价");
  expect(marketCountdown("crops", end, end - 1)).toBe("1 分钟后调价");
  expect(marketCountdown("crops", end, end)).toBeUndefined();
  expect(marketCountdown("crops", NaN, now)).toBeUndefined();
});

test("跨年时分别按本地和区服日历显示当天或明日，同偏移省略本地重复时间", () => {
  const end = Date.parse("2026-12-31T19:00:00Z");
  const china = () => 480;
  expect(marketTimes("cn", end, now, china)).toEqual({
    serverTime: "明日 03:00",
    localTime: undefined,
  });
  expect(marketTimes("europe", end, now, china)).toEqual({
    serverTime: "今天 20:00",
    localTime: "明日 03:00",
  });
  expect(marketTimes("america", end, now, () => 345)).toEqual({
    serverTime: "今天 14:00",
    localTime: "明日 00:45",
  });
  expect(marketTimes("asia", end, Date.parse("2026-12-31T16:00:00Z"), china).serverTime).toBe(
    "今天 03:00",
  );
});

test("设备切换夏令时，区服仍按固定偏移，当前和截止日期按各自偏移判断", () => {
  const before = Date.parse("2027-03-27T22:30:00Z");
  const end = Date.parse("2027-03-28T04:00:00Z");
  expect(marketTimes("europe", end, before, (at) => (at === before ? 60 : 120))).toEqual({
    serverTime: "明日 05:00",
    localTime: "明日 06:00",
  });
});
