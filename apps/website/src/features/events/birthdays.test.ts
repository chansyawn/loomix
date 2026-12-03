import { expect, test } from "vite-plus/test";
import { fixtureRequest } from "../omnidex/data/fixture";
import { neighborFixture } from "../neighbors/fixture";
import { loadBirthdays } from "./birthdays";

test("生日文档读取失败可重试，从图片索引解析角色头像，跳过未收录的生日", async () => {
  const { database: neighbors, catalog, gameplayTags, mapping: imageIndex } = neighborFixture();
  const read = fixtureRequest({ neighbors, catalog, gameplayTags, imageIndex });
  const files: string[] = [];
  let fail = true;
  const request: typeof fetch = async (input) => {
    const file = (input instanceof Request ? input.url : input.toString()).split("/").at(-1)!;
    files.push(file);
    if (file === "neighbors.json" && fail) {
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
  expect(new Set(files)).toEqual(
    new Set(["resource-manifest.json", "neighbors.json", "image-index.json"]),
  );
});

test("头像索引不可用时仍显示友邻生日", async () => {
  const { database: neighbors, catalog, gameplayTags } = neighborFixture();
  const read = fixtureRequest({ neighbors, catalog, gameplayTags });
  const birthdays = await loadBirthdays(async (input) => {
    const url = input instanceof Request ? input.url : input.toString();
    return url.endsWith("image-index.json") ? new Response(null, { status: 503 }) : read(input);
  });
  expect(birthdays.map(({ name, avatar }) => [name, avatar])).toEqual([
    ["蛮蛮", null],
    ["绵朵莉", null],
  ]);
});
