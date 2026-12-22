import { expect, test } from "vite-plus/test";
import { m } from "@/paraglide/messages.js";
import { locales } from "./locales";

test.each(locales)("%s 的列表、筛选和集合数量均完整保留格式化数字", (locale) => {
  for (const count of ["0", "1", "2", "5", "21", "1 234"]) {
    for (const message of [
      m.list_total,
      m.filter_view_results,
      m.collection_size,
      m.variety_count,
      m.dish_count,
      m.flower_color_count,
    ]) {
      expect(message({ count }, { locale }).split(count)).toHaveLength(2);
    }
  }
});

test("单项数量不会拼接固定复数单位", () => {
  expect(m.list_total({ count: "1" }, { locale: "en" })).toBe("Results: 1");
  expect(m.collection_size({ count: "1" }, { locale: "fr" })).toBe("Total : 1");
  expect(m.list_total({ count: "21" }, { locale: "ru" })).toBe("Результаты: 21");
  expect(m.list_total({ count: "1" }, { locale: "zh-Hans" })).toBe("共 1 项");
});
