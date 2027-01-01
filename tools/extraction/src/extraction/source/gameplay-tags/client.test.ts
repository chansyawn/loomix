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

const accessories = {
  40001: { TagId: 40001, TagName: "服装", ParentId: 4294967295, EnumName: "Clothing" },
  527973429: { TagId: 527973429, TagName: "手持饰品", ParentId: 40001, EnumName: "HandHeld" },
  1730872725: {
    TagId: 1730872725,
    TagName: "手部饰品",
    ParentId: 40001,
    EnumName: "HandOrnaments",
  },
  1705670975: { TagId: 1705670975, TagName: "手套", ParentId: 1730872725, EnumName: "Gloves" },
};
const handheld = { nameInGame: { textId: "TagDisplayName_HandHeld" } };
const hand = { nameInGame: { textId: "TagDisplayName_HandOrnaments" } };
const displays = { 527973429: handheld, 1730872725: handheld };
const labels = new Map([
  ["TagDisplayName_HandHeld", "手持配饰"],
  ["TagDisplayName_HandOrnaments", "手部饰品"],
]);
const lookup = { key: (key: string | null | undefined) => labels.get(key ?? "") ?? null };

test("只修正错绑的手部饰品，按原枚举的专用键取词，内部保留原始键", () => {
  const client = createClientGameplayTags(accessories, displays, lookup);
  expect(client.index.get(1730872725).displayName).toBe("手部饰品");
  expect(client.names.get(1730872725)).toEqual({
    source: "corrected",
    textId: hand.nameInGame.textId,
    originalTextId: handheld.nameInGame.textId,
  });
  expect(client.index.get(527973429).displayName).toBe("手持配饰");
  expect(client.names.get(527973429)?.source).toBe("direct");
  expect(client.index.get(1705670975).parentId).toBe(1730872725);
});

test("上游修复、常规枚举回退已适用或修正依据变化时阻止沿用旧修正", () => {
  for (const binding of [hand, {}])
    expect(() =>
      createClientGameplayTags(accessories, { ...displays, 1730872725: binding }, lookup),
    ).toThrow("移除手部饰品修正");
  expect(() => createClientGameplayTags(accessories, { ...displays, 40001: hand }, lookup)).toThrow(
    "专用键已有其他引用",
  );
  expect(() =>
    createClientGameplayTags(accessories, { ...displays, 40001: handheld }, lookup),
  ).toThrow("绑定范围变化");
  expect(() =>
    createClientGameplayTags(
      { ...accessories, 1705670975: { ...accessories[1705670975], ParentId: 40001 } },
      displays,
      lookup,
    ),
  ).toThrow("Gloves 身份或层级变化");
  expect(() =>
    createClientGameplayTags(accessories, displays, {
      key: (key) => (key === hand.nameInGame.textId ? null : lookup.key(key)),
    }),
  ).toThrow("专用文本变化");
});
