import { expect, test } from "vite-plus/test";
import { parseSeasonCalendar } from "./season-calendar.ts";

const calendar = {
  server: "CN",
  startsAt: "2026-12-11T06:00:00+08:00",
  endsAt: "2027-02-22T05:59:59+08:00",
  purchaseEndsAt: "2027-02-22T02:59:59+08:00",
  announcement: "https://example.org/guide",
  passAnnouncement: "https://example.org/pass",
};
const season = { id: 1, eventId: 40001, calendar, endReturnItemId: 200003 };
const read = (...seasons: (typeof season)[]) =>
  parseSeasonCalendar(Buffer.from(JSON.stringify({ seasons })));

test("按区服和奇季核对公告，购买截止须位于活动期间", () => {
  const result = read(season);
  expect(result.seasons).toEqual([season]);
  expect(
    read({ ...season, calendar: { ...calendar, announcement: "https://example.org/update" } })
      .sha256,
  ).not.toBe(result.sha256);
  expect(() => read(season, season)).toThrow("同一区服的奇季日期重复");
  for (const patch of [
    { purchaseEndsAt: calendar.startsAt },
    { purchaseEndsAt: "2027-02-23T06:00:00+08:00" },
    { endsAt: "2027-02-22T05:59:59" },
    { announcement: "file:///guide" },
  ])
    expect(() => read({ ...season, calendar: { ...calendar, ...patch } })).toThrow();
});

test("参与条件按奇季独立补录，邀请门槛须同时提供相遇次数和亲密度等级", () => {
  const first = {
    ...season,
    entryQuestTextId: 123,
    storyQuestTextId: 456,
    postSeasonInvitation: { encounters: 2, bondLevel: 2 },
  };
  const next = { ...season, id: 2, eventId: 40002 };
  expect(read(first, next).seasons).toEqual([first, next]);
  for (const postSeasonInvitation of [{ encounters: 2 }, { encounters: 0, bondLevel: 2 }]) {
    const invalid = { ...first, postSeasonInvitation };
    expect(() => read(invalid)).toThrow();
  }
});
