import { expect, test } from "vite-plus/test";
import { ConceptIconsSchema, emptyConceptIcons } from "../src/assets/index.ts";

test("概念分组必填，身份按组唯一，图片只接受哈希与概念变体或空槽位", () => {
  const groups = emptyConceptIcons();
  const row = { id: 1, name: null, image: null };
  const tab = { ...row, groupId: 1 };
  const parse = (changes: Partial<Record<keyof typeof groups, unknown>>) =>
    ConceptIconsSchema.safeParse({ ...groups, ...changes }).success;
  expect(parse({ habits: undefined })).toBe(false);
  expect(parse({ habits: [row, row] })).toBe(false);
  expect(parse({ omnidexTabs: [tab, tab] })).toBe(false);
  expect(parse({ omnidexTabs: [tab, { ...tab, groupId: 2 }] })).toBe(true);
  for (const image of [
    { assetId: "a".repeat(64), variant: "icon" },
    { assetId: "无效哈希", variant: "concept-icon" },
  ])
    expect(parse({ habits: [{ ...row, image }] })).toBe(false);
});
