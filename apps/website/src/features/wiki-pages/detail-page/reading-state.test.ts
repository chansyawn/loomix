import { createMemoryHistory } from "@tanstack/react-router";
import { expect, test } from "vite-plus/test";
import { createReadingHistory } from "./reading-state";

test.each([false, true])("奇季页签前进和后退分别恢复参与说明，概览展开状态为 %s", (expanded) => {
  const navigation = createMemoryHistory({ initialEntries: ["/seasons"] });
  const history = createReadingHistory();
  const section = "instructions-1";
  const current = () => ({ id: navigation.location.state.__TSR_key, section });
  const restore = (value: boolean) =>
    history.restore(current(), "expanded", false, { section, value });

  history.save(current(), "expanded", expanded);
  navigation.push("/seasons?view=keepsakes");
  expect(restore(expanded)).toBe(expanded);
  history.save(current(), "expanded", !expanded);
  history.save({ ...current(), section: "passes-1" }, "expanded", expanded);
  navigation.back();
  expect(restore(!expanded)).toBe(expanded);
  navigation.forward();
  expect(restore(expanded)).toBe(!expanded);
  expect(history.restore({ ...current(), section: "passes-1" }, "expanded", false)).toBe(expanded);
});

test("切换章节使用初始状态，返回后保留已清空的选择及同章节的其他字段", () => {
  const history = createReadingHistory();
  const page = { id: "a", section: "flowers" };
  history.save(page, "breedingTarget", undefined);
  history.save(page, "zoom", 2);
  const previous = { section: page.section, value: 3 };
  expect(history.restore({ ...page, section: "other" }, "zoom", 1, previous)).toBe(1);
  expect(history.restore(page, "breedingTarget", 1, previous)).toBeUndefined();
  expect(history.restore(page, "zoom", 1, previous)).toBe(2);
});
