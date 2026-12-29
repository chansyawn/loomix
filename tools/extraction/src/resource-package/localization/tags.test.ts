import { expect, test } from "vite-plus/test";
import { parseGameplayTags } from "@loomix/schema/gameplay-tags";
import { createClientGameplayTags } from "../../extraction/source/gameplay-tags/client.ts";
import { projectTagNames } from "./tags.ts";
import { tagLabels } from "./tag-labels.ts";

const label = tagLabels.Ingredients;
const root = { TagId: 1, TagName: "食材", EnumName: "Ingredients", ParentId: 4294967295 };

test("改用专用客户端键的标签在每种语言中都要有原文，不能误记为补译", () => {
  const client = createClientGameplayTags({ 1: root }, {}, { key: () => null });
  client.tags[0]!.displayName = "食材";
  client.names.set(1, { source: "corrected", originalTextId: "old", textId: "ingredients" });
  const data = projectTagNames(client, (id) => (id === "ingredients" ? "Ingredients" : null), {});
  expect(data.byLocale.get("en")!.tags[0]).toMatchObject({ displayName: "Ingredients" });
  expect(data.byLocale.get("en")!.tags[0]).not.toHaveProperty("displayNameSupplemented");
  expect(() => projectTagNames(client, () => null, { Ingredients: label })).toThrow(
    "修正后的玩法标签缺少译文",
  );
});

test("逐语言优先选用客户端显示名，资料集补译仅填补空缺并记录来源", () => {
  const client = createClientGameplayTags(
    { 1: root, 2: { TagId: 2, TagName: "未知", ParentId: 1 } },
    { 1: { nameInGame: { textId: "ingredients" } } },
    { key: (key) => (key === "ingredients" ? "烹饪食材" : null) },
  );
  const projection = projectTagNames(
    client,
    (key, locale) => (key === "ingredients" && locale === "en" ? "Cooking Ingredients" : null),
    { Ingredients: label },
  );
  for (const { locale, supplemented } of projection.report.coverage) {
    const direct = locale === "zh-CN" ? "烹饪食材" : locale === "en" ? "Cooking Ingredients" : null;
    const { tags } = parseGameplayTags(projection.byLocale.get(locale));
    expect(tags[0].displayName).toBe(direct ?? label[locale]);
    expect(tags[0].displayNameSupplemented).toBe(direct ? undefined : true);
    expect(supplemented).toEqual(direct ? [] : [1]);
  }
  expect(projection.report.coverage.every(({ missing }) => missing.join() === "2")).toBe(true);
  expect(projection.byLocale.get("ja")!.tags[1]).toEqual({
    id: 2,
    internalName: "未知",
    parentId: 1,
    displayName: null,
  });
  expect(client.index.get(1).displayName).toBe("烹饪食材");
  const missing = projection.byLocale.get("ja")!.tags[1];
  expect(() =>
    parseGameplayTags({
      tags: [{ ...missing, parentId: null, displayNameSupplemented: true }],
    }),
  ).toThrow("requires a display name");
  expect(() => projectTagNames(client, () => "Ingredients", { Ingredients: label })).toThrow(
    "已覆盖全部语言的标签补译：1",
  );
});

test("拒绝补译指向失效、改名或不唯一的客户端身份以及空译文", () => {
  const client = createClientGameplayTags({ 1: root }, {}, { key: () => null });
  const project = (entry: typeof label) =>
    projectTagNames(client, () => null, { Ingredients: entry });
  expect(() => project({ ...label, internalName: "另一个标签" })).toThrow("身份不匹配");
  expect(() => project({ ...label, ja: " " })).toThrow("缺少文案");
  expect(() => projectTagNames(client, () => null, { Missing: label })).toThrow("身份不匹配");
  const duplicate = { ...client.tags[0], id: 2, internalName: "另一组食材" };
  expect(() =>
    projectTagNames({ ...client, tags: [...client.tags, duplicate] }, () => null, {
      Ingredients: label,
    }),
  ).toThrow("身份不匹配");
});
