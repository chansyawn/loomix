import { expect, test } from "vite-plus/test";
import { placeMapLabels } from "./map-layout";

test("名称避让相邻标记，空间不足时保留图标", () => {
  const marker = { x: 0.5, y: 0.5, labelWidth: 36, size: 30 };
  const station = { x: 0.5, y: 0.64, size: 52 };
  expect(placeMapLabels([marker], station, 500, 600)[0]?.top).toBeGreaterThan(0);
  expect(placeMapLabels([marker], station, 500, 400)[0]?.top).toBeLessThan(0);
  expect(placeMapLabels([marker], station, 32, 32)).toEqual([null]);
});

test("星门和星屿共用标注空间，优先安排靠近边缘的星门", () => {
  const gate = { x: 0.5, y: 0.98, size: 32, labelWidth: 120, priority: 2 };
  const islet = { x: 0.5, y: 0.72, size: 24, labelWidth: 60 };
  const [destination, name] = placeMapLabels([gate, islet], { x: 0.1, y: 0.1, size: 40 }, 300, 200);
  expect(destination?.top).toBeLessThan(0);
  expect(name?.top).toBeLessThan(0);
});

test("无查询结果的星门只留图标，不占名称位置", () => {
  const gate = { x: 0.5, y: 0.5, size: 30, labelWidth: 0, priority: 2 };
  const islet = { x: 0.5, y: 0.25, size: 28, labelWidth: 52 };
  const [destination, name] = placeMapLabels([gate, islet], { x: 0.8, y: 0.8, size: 40 }, 320, 320);
  expect(destination).toBeNull();
  expect(name).not.toBeNull();
});
