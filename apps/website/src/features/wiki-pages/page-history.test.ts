import { createMemoryHistory } from "@tanstack/react-router";
import { expect, test } from "vite-plus/test";
import { createPageHistory } from "./page-history";

test("同一列表的不同浏览记录独立保存入口，返回后只移除本次入口", () => {
  const history = createMemoryHistory({ initialEntries: ["/plants"] });
  const key = () => history.location.state.__TSR_key;
  const links = createPageHistory<string>();
  links.set(key(), "/omnidex/1");
  history.push("/omnidex/1");
  history.push("/plants");
  expect(links.get(key())).toBeUndefined();
  links.set(key(), "/omnidex/2");
  history.push("/omnidex/2");
  history.back();
  expect(links.get(key())).toBe("/omnidex/2");
  links.delete(key());
  expect(links.get(key())).toBeUndefined();
  history.go(-2);
  expect(links.get(key())).toBe("/omnidex/1");
});

test("无历史标识时不保存，超过上限只淘汰最早的记录", () => {
  const entries = createPageHistory<number>();
  entries.set(undefined, 1);
  expect(entries.get(undefined)).toBeUndefined();
  for (let index = 0; index <= 100; index++) entries.set(String(index), index);
  expect(entries.get("0")).toBeUndefined();
  expect(entries.get("1")).toBe(1);
  expect(entries.get("100")).toBe(100);
});
