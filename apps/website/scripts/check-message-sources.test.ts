import { expect, test } from "vite-plus/test";
import { checkMessageSources } from "./check-message-sources";

test.each(["{m.flower_pairing_explanation()}", "${name}", "<b>Title</b>", "a\\nb", "Show 结果"])(
  "拦截译文中的代码、标记和中文残留 %s",
  (title) => {
    expect(() =>
      checkMessageSources(["en"], (_, source) => (source === "messages" ? { title } : {})),
    ).toThrow("en/title");
  },
);

test("允许合法占位符、比较式、日文汉字和客户端原文", () => {
  expect(() =>
    checkMessageSources(["ja", "ko"], (locale, source) =>
      source === "messages"
        ? { title: locale === "ja" ? "件数 ≤ {count}" : "개수 ≤ {count}" }
        : { name: "漢字" },
    ),
  ).not.toThrow();
});

test("网站和客户端不能声明同一条文案", () => {
  expect(() => checkMessageSources(["en"], () => ({ name: "Name" }))).toThrow("来源冲突");
});

test("翻译不能改变文案来源", () => {
  expect(() =>
    checkMessageSources(["zh-Hans", "en"], (locale, source) =>
      source === (locale === "en" ? "messages" : "messages/client") ? { name: "Name" } : {},
    ),
  ).toThrow("来源冲突");
});

test("检查重复占位符，允许译文调整语序", () => {
  const check = (translation: string, original = "{name} {count}") =>
    checkMessageSources(["zh-Hans", "en"], (locale, source) =>
      source === "messages" ? { title: locale === "en" ? translation : original } : {},
    );
  expect(() => check("{count} {name}")).not.toThrow();
  expect(() => check("{count} {name} {count}", "{name} {count} {count}")).not.toThrow();
  expect(() => check("{count} {count} {name}")).toThrow("占位符重复");
});
