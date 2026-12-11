import { expect, test } from "vite-plus/test";
import { findResults, prepareSearch } from "./search";
const rows = prepareSearch([
  { kind: "neighbor", id: 1, name: "蛮蛮", aliases: ["阿蛮", "Manna"] },
  { kind: "item", itemKind: "material", id: 1, name: "蛮蛮的礼物", keywords: ["节日"] },
  { kind: "item", itemKind: "dressUp", id: 60920, name: "咖啡色格纹裤" },
  { kind: "item", itemKind: "dressUp", id: 60561, name: "咖啡色格纹裤" },
  { kind: "collection", memberKind: "dressUp", id: 2, name: "格纹套装" },
]);
test("匹配昵称、英文名、全拼和首字母，精确名优先", () => {
  for (const term of ["阿蛮", " ＭＡＮＮＡ ", "mánmán", "mm"]) {
    expect(findResults(rows, term, "neighbors").map((row) => row.key)).toEqual(["neighbor/1"]);
  }
  expect(findResults(rows, "蛮蛮", "all").map((row) => row.key)).toEqual(["neighbor/1", "item/1"]);
  expect(findResults(rows, "节日", "catalog").map((row) => row.key)).toEqual(["item/1"]);
  expect(findResults(rows, "阿蛮", "starsea")).toEqual([]);
});
test("同名目的地各自保留，右侧类型与范围无关", () => {
  for (const scope of ["all", "catalog"] as const)
    expect(findResults(rows, "格纹裤", scope).map(({ key, label }) => [key, label])).toEqual([
      ["item/60561", "装扮"],
      ["item/60920", "装扮"],
    ]);
  expect(findResults(rows, "阿蛮", "neighbors")[0]).toMatchObject({
    label: "友邻",
    target: { name: "蛮蛮" },
  });
});
test("全部空查询按展示类型各选一例，分类内空查询展示全部", () => {
  const examples = findResults(rows, "  ", "all");
  expect(examples.map((row) => row.label)).toEqual(["装扮", "杂物", "装扮套装", "友邻", "工具"]);
  expect(examples[0]?.key).toBe("item/60561");
  expect(findResults(rows, "", "catalog")).toHaveLength(4);
});
