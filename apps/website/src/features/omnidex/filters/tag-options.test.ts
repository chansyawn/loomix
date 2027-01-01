import { expect, test } from "vite-plus/test";
import { createWebsiteTagIndex } from "../data/website-tags";
import { projectTagFacet } from "../data/tag-facets";
import { flattenFilterOptions, type FilterOption } from "./filter-types";
import { classificationOptions, distinguishTagOptions } from "./tag-options";

test("跳过缺译的中间层，两个可见父级同名时仍各自保留子节点", () => {
  const index = createWebsiteTagIndex([
    { id: 1, internalName: "家具", displayName: "家具", parentId: null },
    { id: 2, internalName: "室内", displayName: "装饰", parentId: 1 },
    { id: 3, internalName: "户外", displayName: "装饰", parentId: 1 },
    { id: 4, internalName: "其他", displayName: null, parentId: 3 },
    { id: 5, internalName: "围墙", displayName: "围墙", parentId: 4 },
  ]);
  const tags = projectTagFacet(index, [2, 5], "家具");
  expect(tags.at(-1)).toEqual({ value: "5", label: "围墙", parentValue: "3" });
  const options = classificationOptions([{ name: "木墙", classificationTags: tags }], "tree");
  expect(
    options.map(({ value, children }) => [value, children?.map((item) => item.value)]),
  ).toEqual([
    ["2", []],
    ["3", ["5"]],
  ]);
  expect(options[1]!.children![0]!.chipLabel).toBe("装饰 / 围墙");
});

test("完整路径重名时先用能区分范围的类型，不因偶然的示例替换分类名称", () => {
  const options: FilterOption[] = [
    { value: "1", label: "木", chipLabel: "材料 / 木" },
    { value: "2", label: "木", chipLabel: "材料 / 木" },
    { value: "3", label: "木", chipLabel: "属性 / 木" },
  ];
  const labeled = distinguishTagOptions(options, (value) =>
    value === "1" ? [{ name: "木板", typeName: "材料" }] : [{ name: "木凳", typeName: "家具" }],
  );
  expect(labeled).toEqual([
    { value: "1", label: "木 · 材料", chipLabel: "材料 / 木 · 材料" },
    { value: "2", label: "木 · 家具", chipLabel: "材料 / 木 · 家具" },
    { value: "3", label: "木", chipLabel: "属性 / 木" },
  ]);
});

test("同类同名选项用各自范围独有的短例子，摘要和树一致，保留物品原名和筛选值", () => {
  const rows = ["花", "很长的喷泉名字", "小喷泉", "花", "水井"].map((name, i) => ({
    name,
    classificationTags: [
      { value: "1", label: "水景" },
      { value: i < 3 ? "2" : "3", label: "泉", parentValue: "1" },
    ],
  }));
  const source = structuredClone(rows);
  const tree = flattenFilterOptions(classificationOptions(rows, "tree"));
  expect(tree.map(({ value, label, chipLabel }) => [value, label, chipLabel])).toEqual([
    ["1", "水景", "水景"],
    ["2", "泉（如小喷泉）", "水景 / 泉（如小喷泉）"],
    ["3", "泉（如水井）", "水景 / 泉（如水井）"],
  ]);
  expect(classificationOptions(rows).map(({ label }) => label)).toEqual(
    tree.map((t) => t.chipLabel),
  );
  expect(rows).toEqual(source);
});

test("没有独有示例时不虚构差异、不展示内部 ID，也不合并同名入口", () => {
  const options = classificationOptions([
    {
      name: "同一件物品",
      classificationTags: [
        { value: "9", label: "鞋" },
        { value: "11", label: "鞋" },
      ],
    },
  ]);
  expect(options).toEqual([
    { value: "9", label: "鞋" },
    { value: "11", label: "鞋" },
  ]);
});

test("父级引用丢失时指出分类身份，不按同名路径猜测或把子级升为根", () => {
  const rows = [
    { name: "木凳", classificationTags: [{ value: "2", label: "木", parentValue: "1" }] },
  ];
  for (const layout of ["tree", "flat"] as const)
    expect(() => classificationOptions(rows, layout)).toThrow("分类 2 缺少上级 1");
});
