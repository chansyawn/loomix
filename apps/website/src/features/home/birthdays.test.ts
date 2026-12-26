import { expect, test } from "vite-plus/test";
import { Temporal } from "temporal-polyfill";
import type { GameServer } from "@/features/game-server/servers";
import { fixtureRequest } from "@/features/omnidex/data/fixture";
import { neighborFixture } from "@/features/neighbors/fixture";
import { loadBirthdays } from "@/features/neighbors/birthdays";
import { upcomingBirthdays } from "./birthday-calendar";
import { serverClock } from "./server-clock";

test("生日文档读取失败可重试，从文档的图片表解析角色头像，跳过未收录的生日", async () => {
  const { database: neighbors, catalog, gameplayTags, mapping: imageIndex } = neighborFixture();
  const read = fixtureRequest({ neighbors, catalog, gameplayTags, imageIndex });
  const files: string[] = [];
  let fail = true;
  const request: typeof fetch = async (input) => {
    const file = (input instanceof Request ? input.url : input.toString()).split("/").at(-1)!;
    files.push(file);
    if (file === "birthdays.json" && fail) {
      fail = false;
      return new Response(null, { status: 503 });
    }
    return read(input);
  };
  await expect(loadBirthdays(request)).rejects.toThrow();
  expect(await loadBirthdays(request)).toEqual([
    { id: 1, name: "蛮蛮", month: 2, day: 22, avatar: `assets/${"c".repeat(64)}.webp` },
    { id: 2, name: "绵朵莉", month: 7, day: 5, avatar: `assets/${"c".repeat(64)}.webp` },
  ]);
  expect(new Set(files)).toEqual(new Set(["birthdays.json"]));
});

test("文档没有头像时仍显示友邻生日", async () => {
  const { database: neighbors, catalog, gameplayTags } = neighborFixture();
  const read = fixtureRequest({ neighbors, catalog, gameplayTags });
  const birthdays = await loadBirthdays(read);
  expect(birthdays.map(({ name, avatar }) => [name, avatar])).toEqual([
    ["蛮蛮", null],
    ["绵朵莉", null],
  ]);
});

test("生日按各区服自然日跨年，零点起将昨天的生日排到最后", () => {
  const birthdays = [
    { id: 1, name: "蛮蛮", month: 2, day: 22, avatar: null },
    { id: 2, name: "绵朵莉", month: 7, day: 5, avatar: null },
    { id: 3, name: "年末", month: 12, day: 31, avatar: null },
    { id: 4, name: "新年", month: 1, day: 1, avatar: null },
  ];
  const namesAt = (server: GameServer, time: string) =>
    upcomingBirthdays(birthdays, serverClock(server, Date.parse(time)).today).map(
      ({ name }) => name,
    );
  const december = ["年末", "新年", "蛮蛮", "绵朵莉"];
  const january = ["新年", "蛮蛮", "绵朵莉", "年末"];
  expect(namesAt("cn", "2026-12-31T15:59:59Z")).toEqual(december);
  expect(namesAt("cn", "2026-12-31T16:00:00Z")).toEqual(january);
  expect(namesAt("europe", "2026-12-31T16:00:00Z")).toEqual(december);
  expect(namesAt("europe", "2026-12-31T23:00:00Z")).toEqual(january);
  expect(namesAt("america", "2026-12-31T23:00:00Z")).toEqual(december);
  expect(namesAt("america", "2027-01-01T05:00:00Z")).toEqual(january);
});

test("跳过不存在的日期，闰日排在下一次真实生日的位置", () => {
  const birthdays = [
    { id: 1, name: "闰日", month: 2, day: 29, avatar: null },
    { id: 2, name: "无效", month: 4, day: 31, avatar: null },
    { id: 3, name: "春天", month: 3, day: 1, avatar: null },
  ];
  const next = (date: string) =>
    upcomingBirthdays(birthdays, Temporal.PlainDate.from(date)).map(({ name }) => name);
  expect(next("2100-02-28")).toEqual(["春天", "闰日"]);
  expect(next("2104-02-29")).toEqual(["闰日", "春天"]);
});
