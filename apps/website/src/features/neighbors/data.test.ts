import { expect, test } from "vite-plus/test";
import { fixtureRequest } from "@/features/omnidex/data/fixture";
import { loadNeighborDirectory, loadNeighbors } from "./data";
import { neighborFixture } from "./fixture";

function neighborRequest() {
  const { database: neighbors, mapping: imageIndex, catalog, gameplayTags } = neighborFixture();
  return fixtureRequest({ neighbors, catalog, gameplayTags, imageIndex });
}

test("友邻列表按友邻标识关联已收录的生日，只传递本地化日期", async () => {
  const { view, birthdays } = await loadNeighbors(neighborRequest());
  expect(view.data.neighbors).toHaveLength(4);
  expect(birthdays).toEqual({ 1: "2 月 22 日", 2: "7 月 5 日" });
});

test("生日文档不可用时仍可浏览所有友邻", async () => {
  const request = neighborRequest();
  const { view, birthdays } = await loadNeighbors(async (input) => {
    const url = input instanceof Request ? input.url : input.toString();
    return url.endsWith("/birthdays.json") ? new Response(null, { status: 503 }) : request(input);
  });
  expect(view.data.neighbors).toHaveLength(4);
  expect(birthdays).toEqual({});
});

test("友邻名册按标识关联头像，缺少生日的友邻仍保留姓名", async () => {
  const directory = await loadNeighborDirectory(neighborRequest());
  expect(directory[2]).toMatchObject({ name: "绵朵莉", avatar: expect.any(String) });
  expect(directory[2]?.aliases).toContain("咪朵");
  expect(directory[3]).toMatchObject({ name: "云果", avatar: null });
});
