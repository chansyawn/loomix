import { expect, test } from "vite-plus/test";
import { filterRelations } from "./model";

test("关联搜索忽略条件文本，保留同名条目和原始顺序", () => {
  const entries = [
    { name: "木桌", condition: "碎木" },
    { name: "木椅", condition: "木桌" },
    { name: "木桌", condition: "木材" },
  ];
  const search = (keyword: string) => filterRelations(entries, keyword);
  expect(search("  ")).toBe(entries);
  expect(search(" 木桌 ")).toEqual([entries[0], entries[2]]);
  expect(search("muzhuo")).toEqual([entries[0], entries[2]]);
  expect(search("碎木")).toEqual([]);
});
test("详情关联使用已有别名，允许导航标签与原名不同", () => {
  const entries = [{ label: "锦鲤", aliases: ["Cyprinus carpio"] }];
  expect(filterRelations(entries, "carpio")).toEqual(entries);
});
