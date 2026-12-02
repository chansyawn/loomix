import { expect, test } from "vite-plus/test";
import { siteEvents } from "./events";
import { parseEvents, type SiteEvent } from "./model";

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

test("公测于北京时间 9 点开启", () => {
  const event = siteEvents.find((item) => item.id === "open-beta")!;
  expect(event).toMatchObject({ kind: "point", at: "2026-12-04T09:00:00+08:00" });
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
