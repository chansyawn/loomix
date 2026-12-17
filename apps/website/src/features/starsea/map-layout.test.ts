import { expect, test } from "vite-plus/test";
import { placeMapLabels } from "./map-layout";

test("名称避让相邻标记，空间不足时保留图标", () => {
  const marker = { x: 0.5, y: 0.5, name: "星屿" };
  expect(placeMapLabels([marker], [], 500, 400, 30)[0]?.top).toBeGreaterThan(0);
  expect(placeMapLabels([marker], [{ x: 0.5, y: 0.58 }], 500, 400, 30)[0]?.top).toBeLessThan(0);
  expect(placeMapLabels([marker], [], 32, 32, 30)).toEqual([null]);
});
