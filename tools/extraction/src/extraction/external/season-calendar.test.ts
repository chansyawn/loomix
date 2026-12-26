import { expect, test } from "vite-plus/test";
import { globalAnnouncements, parseSeasonCalendar } from "./season-calendar.ts";

const period = {
  clock: "fixed",
  servers: ["cn", "asia", "tw-hk-mo", "europe", "america"],
  startsAt: "2026-12-11T06:00:00+08:00",
  endsAt: "2027-02-22T05:59:59+08:00",
  purchaseEndsAt: "2027-02-22T02:59:59+08:00",
  passEndsAt: "2027-02-22T05:59:59+08:00",
};
const cn = { guide: "https://example.cn/guide", pass: "https://example.cn/pass" };
const global = {
  guide: "https://example.org/guide",
  pass: "https://example.org/pass",
  translations: { "zh-CN": { guide: "https://example.org/zh-cn/guide" } },
};
const calendar = { periods: [period], cn, global };
const season = { id: 1, eventId: 40001, calendar, endReturnItemId: 200003, limitedTitleIds: [] };
const read = (...seasons: unknown[]) =>
  parseSeasonCalendar(Buffer.from(JSON.stringify({ seasons })));

test("统一时刻换算到各服当地日期，季卡停售与失效分别保留", () => {
  const { periods } = read(season).seasons[0]!.calendar;
  expect(periods.map(({ server }) => server)).toEqual(period.servers);
  for (const entry of periods) {
    for (const key of ["startsAt", "endsAt", "purchaseEndsAt", "passEndsAt"] as const)
      expect(Date.parse(entry[key])).toBe(Date.parse(period[key]));
  }
  expect(periods[3]?.startsAt).toBe("2026-12-10T23:00:00+01:00");
  expect(periods[4]).toMatchObject({
    startsAt: "2026-12-10T17:00:00-05:00",
    purchaseEndsAt: "2027-02-21T13:59:59-05:00",
    passEndsAt: "2027-02-21T16:59:59-05:00",
  });
});

test("按服开服的公告使用固定时差，单独排期的区服可以有自己的时刻，未公告区服留空", () => {
  const local = {
    clock: "server",
    servers: ["europe", "america"],
    startsAt: "2027-06-01T06:00:00",
    endsAt: "2027-07-01T05:59:59",
    purchaseEndsAt: "2027-06-30T21:59:59",
    passEndsAt: "2027-07-01T02:59:59",
  };
  const periods = [{ ...period, servers: ["cn"] }, local];
  const result = read({ ...season, calendar: { ...calendar, periods } }).seasons[0]!.calendar;
  expect(result.periods.map(({ startsAt }) => startsAt)).toEqual([
    period.startsAt,
    "2027-06-01T06:00:00+01:00",
    "2027-06-01T06:00:00-05:00",
  ]);
  expect(result.periods[1]?.passEndsAt).toBe("2027-07-01T02:59:59+01:00");
  for (const startsAt of [period.startsAt, "2027-06-01T06:00:00Z"])
    expect(() =>
      read({ ...season, calendar: { ...calendar, periods: [{ ...local, startsAt }] } }),
    ).toThrow();
});

test("按公告分别选择译文和英语原文，国服资料独立，来源变化影响摘要", () => {
  const result = read(season);
  expect(result.seasons[0]!.calendar).toMatchObject({
    cn,
    global: { guide: global.translations["zh-CN"].guide, pass: global.pass },
  });
  for (const locale of ["en", "de"] as const)
    expect(globalAnnouncements(global, locale)).toEqual({ guide: global.guide, pass: global.pass });
  const domestic = { cn, periods: [{ ...period, servers: ["cn"] }] };
  expect(read({ ...season, calendar: domestic }).seasons[0]!.calendar.global).toBeUndefined();
  expect(
    read({ ...season, calendar: { ...calendar, global: { ...global, translations: {} } } }).sha256,
  ).not.toBe(result.sha256);
});

test("拒绝重复排期、区服和来源不符、日期倒置及无效链接", () => {
  expect(() => read(season, season)).toThrow("奇季公告重复");
  for (const invalid of [
    { ...calendar, periods: [period, period] },
    { ...calendar, periods: [] },
    { ...calendar, global: undefined },
    { ...calendar, cn: { ...cn, guide: "file:///guide" } },
    { ...calendar, global: { ...global, translations: { fr: { pass: "http://example.org" } } } },
  ])
    expect(() => read({ ...season, calendar: invalid })).toThrow();
  for (const patch of [
    { servers: ["cn", "cn"] },
    { servers: ["unknown"] },
    { purchaseEndsAt: period.startsAt },
    { purchaseEndsAt: "2027-02-23T06:00:00+08:00" },
    { passEndsAt: "2027-02-22T01:59:59+08:00" },
    { endsAt: "2027-02-22T05:59:59" },
  ])
    expect(() =>
      read({ ...season, calendar: { ...calendar, periods: [{ ...period, ...patch }] } }),
    ).toThrow();
});

test("参与条件按奇季独立补录，邀请门槛须同时提供相遇次数和亲密度等级", () => {
  const first = {
    ...season,
    entryQuestTextId: 123,
    storyQuestTextId: 456,
    postSeasonInvitation: { encounters: 2, bondLevel: 2 },
  };
  const next = { ...season, id: 2, eventId: 40002 };
  const [current, future] = read(first, next).seasons;
  expect(current?.postSeasonInvitation).toEqual(first.postSeasonInvitation);
  expect(future?.postSeasonInvitation).toBeUndefined();
  for (const postSeasonInvitation of [{ encounters: 2 }, { encounters: 0, bondLevel: 2 }])
    expect(() => read({ ...first, postSeasonInvitation })).toThrow();
});
