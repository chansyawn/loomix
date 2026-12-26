import { expect, test } from "vite-plus/test";
import { serverClock } from "./server-clock";

test("五个区服采用固定时差，夏季仍按欧洲 UTC+1、美洲 UTC-5 换算", () => {
  const time = Date.parse("2026-07-01T03:08:00Z");
  for (const server of ["cn", "asia", "tw-hk-mo"] as const) {
    expect(serverClock(server, time)).toMatchObject({
      time: "11:08",
      zone: "UTC+8",
      minutesUntilRefresh: 18 * 60 + 52,
    });
  }
  expect(serverClock("europe", time)).toMatchObject({
    time: "04:08",
    zone: "UTC+1",
    minutesUntilRefresh: 112,
  });
  const america = serverClock("america", time);
  expect(america.dateTime).toBe("2026-06-30T22:08-05:00");
  expect(america).toMatchObject({ time: "22:08", zone: "UTC-5", minutesUntilRefresh: 472 });
});

test("距每日刷新按整分钟显示，06:00 整开始计算次日的刷新", () => {
  const reset = Date.parse("2026-12-25T06:00:00+08:00");
  expect(serverClock("cn", reset - 1).minutesUntilRefresh).toBe(1);
  expect(serverClock("cn", reset).minutesUntilRefresh).toBe(24 * 60);
  expect(serverClock("cn", reset + 59_999).minutesUntilRefresh).toBe(24 * 60);
  expect(serverClock("cn", reset + 60_000).minutesUntilRefresh).toBe(24 * 60 - 1);
});
