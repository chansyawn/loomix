import { expect, test } from "vite-plus/test";
import type { SiteEvent } from "../events/model";
import { calendarEntries, dayEntries } from "./entries";
import { clockWindow } from "./clock";
import { moveMonth, selectDate } from "./navigation";

const range = { start: "2026-12-28", end: "2027-02-01" };
const events: SiteEvent[] = [
  {
    id: "winter",
    kind: "interval",
    title: "冬日",
    startsAt: "2026-12-28T00:00:00+08:00",
    endsAt: "2027-01-02T00:00:00+08:00",
  },
  { id: "night", kind: "point", title: "夜市", at: "2027-01-01T15:59:00Z" },
  {
    id: "late",
    kind: "interval",
    title: "彻夜",
    startsAt: "2027-01-01T10:00:00Z",
    endsAt: "2027-01-01T16:01:00Z",
  },
];
const birthdays = [{ id: 1, name: "蛮蛮", month: 1, day: 1, avatar: "role.webp" }];

test("跨年补位、北京时间 23:59 时点、跨午夜时段与全天生日共用日期归属", () => {
  const entries = calendarEntries(events, birthdays, range);
  const select = (date: string) => dayEntries(entries, date).map((entry) => entry.display.id);
  expect(select("2026-12-28")).toEqual(["event:winter"]);
  expect(select("2027-01-01")).toEqual([
    "birthday:1:2027",
    "event:winter",
    "event:late",
    "event:night",
  ]);
  expect(select("2027-01-02")).toEqual(["event:late"]);
  expect(select("2027-01-03")).toEqual([]);
  expect(dayEntries(entries, "2027-01-01")[0].neighbor).toEqual(birthdays[0]);
  expect(entries.find((entry) => entry.display.id === "event:night")?.display).toMatchObject({
    start: "2027-01-01",
    end: "2027-01-02",
    title: "夜市 23:59",
    allDay: true,
  });
});

test("闰日按年份生成，跳过不存在的月日", () => {
  const birthdays = [
    { id: 2, name: "闰日", month: 2, day: 29, avatar: null },
    { id: 3, name: "无效", month: 4, day: 31, avatar: null },
  ];
  for (const year of [2027, 2028]) {
    const entries = calendarEntries([], birthdays, {
      start: `${year}-02-01`,
      end: `${year}-05-02`,
    });
    expect(entries.map((entry) => entry.display.id)).toEqual(
      year === 2028 ? ["birthday:2:2028"] : [],
    );
  }
});

test("时钟在北京时间午夜及事件边界切换，手动选日独立于时钟", () => {
  const midnight = Date.parse("2027-01-01T00:00:00+08:00");
  expect(clockWindow(midnight - 1, events).next).toBe(midnight);
  expect(clockWindow(midnight, events).current).toBe(midnight);
  const at = Date.parse("2027-01-01T15:59:00Z");
  expect(clockWindow(at - 1, events).next).toBe(at);
  expect(clockWindow(at, events).current).toBe(at);
  expect(selectDate("2026-12-31")).toEqual({ date: "2026-12-31", month: "2026-12-01" });
  expect(moveMonth("2026-12-01", 1)).toEqual({ date: "2027-01-01", month: "2027-01-01" });
});
