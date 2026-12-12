import { expect, test } from "vite-plus/test";
import { locales, requestedLocale } from "./locales";
import { translatedWebsiteLocales } from "@loomix/schema/website-resources";

test("界面语言覆盖全部资料语言，语言前缀可用于首选项协商", () => {
  expect(locales).toEqual(["zh-Hans", ...translatedWebsiteLocales]);
  for (const locale of locales) expect(requestedLocale(locale)).toBe(locale);
});

test.each([
  ["zh-TW, en;q=0.9", "zh-Hant"],
  ["zh-HK, ja;q=0.9", "zh-Hant"],
  ["zh-Hans-TW", "zh-Hans"],
  ["zh, en;q=0.9", "zh-Hans"],
  ["zh;q=0.3, ja-JP;q=0.8", "ja"],
  ["en-US, ja-JP", "en"],
  ["ko-KR, en;q=0.8", "ko"],
  ["pt-BR, es;q=0.5", "pt"],
  ["nl, id-ID;q=0.9", "id"],
  ["zh-MO;q=0, en;q=invalid, xx;q=1", undefined],
  [null, undefined],
])("按浏览器请求语言匹配 %s", (header, locale) => {
  expect(requestedLocale(header)).toBe(locale);
});
