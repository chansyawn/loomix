import { expect, test, vi } from "vite-plus/test";
import { clockWindow } from "./clock";
import type { SiteEvent } from "./model";
import { recentEntries } from "./recent-entries";

const now = Date.parse("2027-01-01T12:00:00+08:00");
const point = (id: string, at: string): SiteEvent => ({ id, title: id, kind: "point", at });
const interval = (id: string, startsAt: string, endsAt: string): SiteEvent => ({
  id,
  title: id,
  kind: "interval",
  startsAt,
  endsAt,
});

test("保留全部进行中、七天内开始与三天内结束的活动，使用北京时间确定边界", () => {
  const events = [
    point("已超出回看范围", "2026-12-28T15:59:00Z"),
    point("超出七天", "2027-01-08T16:00:00Z"),
    point("第七天", "2027-01-08T15:59:00Z"),
    point("当天稍后", "2027-01-01T13:00:00+08:00"),
    interval("已结束", "2026-12-22T00:00:00+08:00", "2027-01-01T12:00:00+08:00"),
    interval("跨年进行中", "2026-12-01T00:00:00+08:00", "2027-01-20T00:00:00+08:00"),
    point("第三天", "2026-12-28T16:00:00Z"),
  ];
  expect(recentEntries(events, [], now).map(({ title, status }) => [title, status])).toEqual([
    ["跨年进行中", "进行中"],
    ["当天稍后", "即将开始"],
    ["第七天", "即将开始"],
    ["已结束", "已结束"],
    ["第三天", "已结束"],
  ]);
});

test("补位的后续活动按开始时间排序且不标注状态", () => {
  const birthday = { id: 1, name: "蛮蛮", month: 1, day: 10, avatar: "role.webp" };
  const events = [
    point("最晚", "2027-03-01T00:00:00+08:00"),
    point("较晚", "2027-01-11T00:00:00+08:00"),
    point("刚发生", "2027-01-01T12:00:00+08:00"),
  ];
  const entries = recentEntries(events, [birthday], now);
  expect(entries.map(({ id, status }) => [id, status])).toEqual([
    ["event:刚发生", "已结束"],
    ["birthday:1:2027", undefined],
    ["event:较晚", undefined],
  ]);
  expect(entries[1].neighbor).toEqual(birthday);
  expect(recentEntries(events.slice(0, 1), [], now)).toHaveLength(1);
});

test("友邻生日按北京时间全天计算，跨年时保留刚结束的生日", () => {
  const birthdays = [
    { id: 1, name: "蛮蛮", month: 12, day: 31, avatar: null },
    { id: 2, name: "绵朵莉", month: 1, day: 1, avatar: null },
  ];
  expect(recentEntries([], birthdays, now).map(({ id, status }) => [id, status])).toEqual([
    ["birthday:2:2027", "进行中"],
    ["birthday:1:2026", "已结束"],
  ]);
});

test("按真实日期寻找下一次闰日生日，跳过无效的月日", () => {
  const birthdays = [
    { id: 1, name: "闰日", month: 2, day: 29, avatar: null },
    { id: 2, name: "无效", month: 4, day: 31, avatar: null },
  ];
  const afterLeapDay = Date.parse("2096-03-05T00:00:00+08:00");
  expect(recentEntries([], birthdays, afterLeapDay).map(({ id }) => id)).toEqual([
    "birthday:1:2104",
  ]);
});

test("时钟在北京时间午夜及活动开始和结束时更新", () => {
  const event = interval("当日活动", "2027-01-01T15:00:00+08:00", "2027-01-01T18:00:00+08:00");
  const boundaries = [
    Date.parse("2027-01-01T00:00:00+08:00"),
    Date.parse("2027-01-01T15:00:00+08:00"),
    Date.parse("2027-01-01T18:00:00+08:00"),
  ];
  for (const boundary of boundaries) {
    expect(clockWindow(boundary - 1, [event]).next).toBe(boundary);
    expect(clockWindow(boundary, [event]).current).toBe(boundary);
  }
  const [, start, end] = boundaries;
  expect(
    [start - 1, start, end - 1, end].map((time) => recentEntries([event], [], time)[0].status),
  ).toEqual(["即将开始", "进行中", "进行中", "已结束"]);
});

test("命名时区缺少日期分量时仍按北京时间跨年", () => {
  const boundary = Date.parse("2026-12-31T16:00:00Z");
  const parts = vi.spyOn(Intl.DateTimeFormat.prototype, "formatToParts").mockReturnValue([]);
  try {
    expect(clockWindow(boundary - 1, []).next).toBe(boundary);
    expect(clockWindow(boundary, []).current).toBe(boundary);
  } finally {
    parts.mockRestore();
  }
});
