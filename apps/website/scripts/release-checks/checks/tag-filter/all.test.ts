import { expect, test } from "vite-plus/test";
import { checkAllTagFilter } from "./all.ts";
import { allFilterFixture } from "../fixture.ts";
import type { TagFilterFixture } from "../fixture.ts";

function rootOf(fixture: TagFilterFixture, name: string) {
  const root = fixture.tags.find((tag) => tag.parentId === null && tag.internalName === name);
  if (!root) throw new Error(`缺少测试根 ${name}`);
  return root;
}

function childOf(fixture: TagFilterFixture, parentId: number) {
  const child = fixture.tags.find((tag) => tag.parentId === parentId);
  if (!child) throw new Error(`缺少测试子级 ${parentId}`);
  return child;
}

test("自动纳入有图鉴物品引用的新分支及其祖先", () => {
  const result = checkAllTagFilter(allFilterFixture());
  expect(result.issues).toEqual([]);
  expect(result.summary).toContain("3 个根，6 个可见标签");
});

test("报告被缺名打断的祖先路径", () => {
  const fixture = allFilterFixture();
  const root = rootOf(fixture, "颜色");
  root.displayName = null;
  const result = checkAllTagFilter(fixture);
  expect(result.issues).toContainEqual({
    path: `标签 ${root.id}`,
    message: "缺少图鉴筛选节点：颜色",
  });
  expect(result.issues).toContainEqual({
    path: `标签 ${childOf(fixture, root.id).id}`,
    message: "父级与客户端不符",
  });
});

test("没有可见标签的根不进入筛选", () => {
  const fixture = allFilterFixture();
  const root = rootOf(fixture, "颜色");
  const child = childOf(fixture, root.id);
  fixture.records = fixture.records.filter((record) => !record.tagIds.includes(child.id));
  const result = checkAllTagFilter(fixture);
  expect(result.issues).toEqual([]);
  expect(result.summary).toContain("2 个根，4 个可见标签");
});

test("有译文的标签即使包含下划线也保留客户端原文", () => {
  const fixture = allFilterFixture();
  const ingredientRoot = rootOf(fixture, "食材");
  const child = childOf(fixture, ingredientRoot.id);
  child.displayName = "坏_标签";
  const result = checkAllTagFilter(fixture);
  expect(result.issues).toEqual([]);
});

test("同级重名通过标识区分", () => {
  const fixture = allFilterFixture();
  const root = rootOf(fixture, "颜色");
  const child = childOf(fixture, root.id);
  const nextId = Math.max(...fixture.tags.map((tag) => tag.id)) + 1;
  fixture.tags.push({
    id: nextId,
    internalName: "颜色_重复子项",
    parentId: root.id,
    displayName: child.displayName,
  });
  fixture.records.push({ id: nextId, tagIds: [nextId] });
  const result = checkAllTagFilter(fixture);
  expect(result.issues).toEqual([]);
});
