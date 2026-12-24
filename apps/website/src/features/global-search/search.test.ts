import { expect, test } from "vite-plus/test";
import { getLocale, overwriteGetLocale } from "@/paraglide/runtime.js";
import { findResults, prepareSearch } from "./search";
const rows = prepareSearch([
  { kind: "neighbor", id: 1, name: "蛮蛮", aliases: ["阿蛮", "Manna"] },
  { kind: "item", itemKind: "material", id: 1, name: "蛮蛮的礼物", keywords: ["节日"] },
  { kind: "item", itemKind: "clothing", id: 60920, name: "咖啡色格纹裤" },
  { kind: "item", itemKind: "clothing", id: 60561, name: "咖啡色格纹裤" },
  { kind: "collection", memberKind: "clothing", id: 2, name: "格纹套装" },
]);
test("匹配昵称、英文名、全拼和首字母，精确名优先", () => {
  for (const term of ["阿蛮", " ＭＡＮＮＡ ", "mánmán", "mm"]) {
    expect(findResults(rows, term, "neighbors").map((row) => row.key)).toEqual(["neighbor/1"]);
  }
  expect(findResults(rows, "蛮蛮", "all").map((row) => row.key)).toEqual(["neighbor/1", "item/1"]);
  expect(findResults(rows, "节日", "omnidex").map((row) => row.key)).toEqual(["item/1"]);
  expect(findResults(rows, "阿蛮", "starsea")).toEqual([]);
});
test("同名目的地各自保留，右侧类型与范围无关", () => {
  for (const scope of ["all", "omnidex"] as const)
    expect(findResults(rows, "格纹裤", scope).map(({ key, label }) => [key, label])).toEqual([
      ["item/60561", "服饰"],
      ["item/60920", "服饰"],
    ]);
  expect(findResults(rows, "阿蛮", "neighbors")[0]).toMatchObject({
    label: "友邻",
    target: { name: "蛮蛮" },
  });
});
test("全部空查询跳过当前资料缺少的示例，分类内空查询展示全部", () => {
  const examples = findResults(
    prepareSearch([
      { kind: "item", itemKind: "plant", id: 30161, name: "苹果" },
      { kind: "neighbor", id: 11, name: "蛮蛮" },
    ]),
    "  ",
    "all",
  );
  expect(examples.map((row) => row.target.name)).toEqual(["蛮蛮", "苹果", "花卉杂交"]);
  expect(findResults(rows, "", "omnidex")).toHaveLength(4);
});

test("切换语言后按稳定标识展示本地化示例和结果分类", () => {
  const original = getLocale;
  try {
    overwriteGetLocale(() => "en");
    const localized = prepareSearch([
      { kind: "item", itemKind: "clothing", id: 1, name: "Jacket" },
      { kind: "item", itemKind: "plant", id: 30161, name: "Apple" },
      { kind: "collection", memberKind: "clothing", id: 2, name: "Summer" },
      { kind: "card", cardKind: "inspoCard", id: 3, targetId: 4, name: "Chair" },
    ]);
    expect(findResults(localized, "", "all")[0]?.target.name).toBe("Apple");
    expect(findResults(localized, "", "omnidex").map((row) => row.label)).toEqual([
      "Plants",
      "Inspo Card",
      "Clothing",
      "Outfits",
    ]);
  } finally {
    overwriteGetLocale(original);
  }
});
