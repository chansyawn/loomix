import { expect, test } from "vite-plus/test";
import { findResults, prepareSearch } from "./search";
const rows = prepareSearch([
  { kind: "neighbor", id: 1, name: "蛮蛮", aliases: ["阿蛮", "Manna"] },
  { kind: "item", id: 1, name: "蛮蛮的礼物", keywords: ["节日"] },
  { kind: "item", id: 60561, name: "咖啡色格纹裤" },
  { kind: "item", id: 60920, name: "咖啡色格纹裤" },
]);
test("匹配昵称、英文名、全拼和首字母，精确名优先", () => {
  for (const term of ["阿蛮", " ＭＡＮＮＡ ", "mánmán", "mm"]) {
    expect(findResults(rows, term, "友邻").map((row) => row.key)).toEqual(["neighbor/1"]);
  }
  expect(findResults(rows, "蛮蛮", "全部").map((row) => row.key)).toEqual(["neighbor/1", "item/1"]);
  expect(findResults(rows, "节日", "万象收藏").map((row) => row.key)).toEqual(["item/1"]);
  expect(findResults(rows, "阿蛮", "星海")).toEqual([]);
});
test("同名目的地可区分，空输入浏览对应范围", () => {
  expect(findResults(rows, "格纹裤", "全部").map((row) => row.label)).toEqual([
    "物品 · 60561",
    "物品 · 60920",
  ]);
  expect(findResults(rows, "", "全部").map((row) => row.scope)).toEqual([
    "万象收藏",
    "友邻",
    "专题",
    "专题",
  ]);
  expect(findResults(rows, "", "万象收藏")).toHaveLength(3);
});
