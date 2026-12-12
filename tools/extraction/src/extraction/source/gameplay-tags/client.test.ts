import { expect, test } from "vite-plus/test";
import { createClientGameplayTags } from "./client.ts";

const tables = { key: (key: string | null | undefined) => (key === "red" ? "红色" : null) };
const tree = {
  1: { TagId: 1, TagName: "颜色", ParentId: 4294967295, EnumName: "Color" },
  2: { TagId: 2, TagName: "红", ParentId: 1, EnumName: "Red" },
};

test("客户端标签仅归一化明确的无父级哨兵，统一解析显示文本", () => {
  const result = createClientGameplayTags(tree, { 2: { nameInGame: { textId: "red" } } }, tables);
  expect(result.tags[0]!.parentId).toBeNull();
  expect(result.tags[1]!.displayName).toBe("红色");
  expect(result.index.ancestors(2).map((tag) => tag.id)).toEqual([2, 1]);
});

test("未知父级和字典键与标签ID不一致均停止提取", () => {
  expect(() => createClientGameplayTags({ 1: { ...tree[1], ParentId: 99 } }, {}, tables)).toThrow(
    "Unknown parent tag",
  );
  expect(() => createClientGameplayTags({ 99: tree[1] }, {}, tables)).toThrow("key mismatch");
});

test("标签原始键优先，缺失时再规范化空格并查找唯一的标签枚举键", () => {
  const texts = new Map([
    ["TagDisplayName_Color", "颜色"],
    ["TagDisplayName_Red", "红色"],
    ["FurnitureSize", "尺寸"],
    ["Unused", "无关的界面文本"],
    ["special", "朱红"],
  ]);
  const lookup = { key: (key: string | null | undefined) => texts.get(key ?? "") ?? null };
  const source = {
    ...tree,
    3: { TagId: 3, TagName: "尺寸", ParentId: 4294967295, EnumName: "FurnitureSize" },
    4: { TagId: 4, TagName: "其他", ParentId: 4294967295, EnumName: "Unused" },
  };
  const result = createClientGameplayTags(
    source,
    {
      1: { nameInGame: { textId: "TagDisplayName_Color " } },
      2: { nameInGame: { textId: "invalid" } },
    },
    lookup,
  );
  expect(result.tags.map((tag) => tag.displayName)).toEqual(["颜色", "红色", "尺寸", null]);
  expect(result.names.get(1)).toEqual({ source: "trimmed", textId: "TagDisplayName_Color" });
  expect(result.names.get(2)).toEqual({ source: "enum", textId: "TagDisplayName_Red" });
  const explicit = createClientGameplayTags(
    tree,
    { 2: { nameInGame: { textId: "special" } } },
    lookup,
  );
  expect(explicit.index.get(2).displayName).toBe("朱红");
});

test("枚举重复或被其他节点明确引用的键不参与推导", () => {
  const result = createClientGameplayTags(
    {
      ...tree,
      3: { TagId: 3, TagName: "另一红", ParentId: 1, EnumName: "Red" },
      4: { TagId: 4, TagName: "指定名称", ParentId: 1, EnumName: "Custom" },
    },
    { 4: { nameInGame: { textId: "TagDisplayName_Color" } } },
    { key: (key) => (key ? "已有名称" : null) },
  );
  expect(result.tags.map((tag) => tag.displayName)).toEqual([null, null, null, "已有名称"]);
  expect(result.names.get(1)).toMatchObject({
    source: "conflict",
    candidate: "TagDisplayName_Color",
  });
  expect(result.names.get(2)).toMatchObject({
    source: "conflict",
    candidate: "TagDisplayName_Red",
  });
});
