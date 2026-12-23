import { expect, test } from "vite-plus/test";
import { listNavigation, type ListLayout } from "./layout";

test("切换布局替换历史记录并回到页首", () => {
  for (const layout of ["grid", "table"] as const) {
    const current: { layout: ListLayout } = { layout };
    const next = layout === "grid" ? "table" : "grid";
    expect(listNavigation(current, () => ({ layout: next }))).toMatchObject({
      replace: true,
      resetScroll: true,
    });
  }
});

test("同一布局内表格自行管理滚动，连续输入替换历史记录", () => {
  const table = { layout: "table", q: "" };
  const grid = { layout: "grid", q: "" };
  expect(listNavigation(table, { ...table, q: "花" })).toMatchObject({
    replace: false,
    resetScroll: false,
  });
  expect(listNavigation(grid, (previous) => ({ ...previous, q: "花" }), true)).toMatchObject({
    replace: true,
    resetScroll: true,
  });
});
