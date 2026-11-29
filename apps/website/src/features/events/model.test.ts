import { expect, test } from "vite-plus/test";
import { siteEvents } from "./events";
import { eventStatus, parseEvents, type SiteEvent } from "./model";

const point = {
  id: "test",
  title: "开启",
  kind: "point",
  at: "2026-12-04T02:00:00Z",
} satisfies SiteEvent;
const interval = {
  id: "week",
  title: "一周",
  kind: "interval",
  startsAt: point.at,
  endsAt: "2026-12-11T10:00:00+08:00",
} satisfies SiteEvent;

test("公测开启保留原时刻，到点后标为已发生", () => {
  const event = siteEvents.find((item) => item.id === "open-beta")!;
  expect(event).toMatchObject({ kind: "point", at: "2026-12-04T10:00:00+08:00" });
  const at = Date.parse(point.at);
  expect([eventStatus(event, at - 1), eventStatus(event, at)]).toEqual(["即将发生", "已发生"]);
});

test("持续事件含开始时刻，到结束时刻标为已结束", () => {
  const start = Date.parse(interval.startsAt);
  const end = Date.parse(interval.endsAt);
  expect([start - 1, start, end - 1, end].map((now) => eventStatus(interval, now))).toEqual([
    "即将开始",
    "进行中",
    "进行中",
    "已结束",
  ]);
});

test("拒绝矛盾字段、重复身份、非法时刻与倒置时段", () => {
  for (const input of [
    [point, point],
    [{ ...point, endsAt: interval.endsAt }],
    [{ ...point, at: "2026-12-04T10:00:00" }],
    [{ ...point, at: "2026-02-30T10:00:00Z" }],
    [{ ...point, at: "2026-12-04T10:00:00+99:99" }],
    [{ ...interval, endsAt: point.at }],
    [{ ...interval, endsAt: "2026-12-01T00:00:00Z" }],
  ])
    expect(() => parseEvents(input)).toThrow();
});
