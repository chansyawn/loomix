import { expect, test } from "vite-plus/test";
import { filterRelations } from "./model";

test("关联搜索只匹配目标名称，保留同名条目和原始顺序", () => {
  const entries = [
    { name: "木桌", condition: "碎木" },
    { name: "木椅", condition: "木桌" },
    { name: "木桌", condition: "木材" },
  ];
  const search = (keyword: string) => filterRelations(entries, keyword, (item) => item.name);
  expect(search("  ")).toBe(entries);
  expect(search(" 木桌 ")).toEqual([entries[0], entries[2]]);
  expect(search("muzhuo")).toEqual([entries[0], entries[2]]);
  expect(search("碎木")).toEqual([]);
});
