import { expect, test } from "vite-plus/test";
import { fixtureRequest } from "../omnidex-fixture";
import { neighborFixture } from "../neighbors/fixture";
import { loadBirthdays } from "./birthdays";

test("生日文档读取失败可重试，只下载清单和友邻，跳过未收录的生日", async () => {
  const { database: neighbors, catalog, gameplayTags } = neighborFixture();
  const read = fixtureRequest({ neighbors, catalog, gameplayTags });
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
    { id: 1, name: "蛮蛮", month: 2, day: 22 },
    { id: 2, name: "绵朵莉", month: 7, day: 5 },
  ]);
  expect([...new Set(files)]).toEqual(["resource-manifest.json", "neighbors.json"]);
});
