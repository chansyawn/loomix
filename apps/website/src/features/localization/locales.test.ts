import { expect, test } from "vite-plus/test";
import { requestedLocale } from "./locales";

test.each([
  ["zh-TW, en;q=0.9", "zh-Hant"],
  ["zh-HK, ja;q=0.9", "zh-Hant"],
  ["zh-Hans-TW", "zh-Hans"],
  ["zh, en;q=0.9", "zh-Hans"],
  ["zh;q=0.3, ja-JP;q=0.8", "ja"],
  ["en-US, ja-JP", "en"],
  ["zh-MO;q=0, en;q=invalid, xx;q=1", undefined],
  [null, undefined],
])("按浏览器请求语言匹配 %s", (header, locale) => {
  expect(requestedLocale(header)).toBe(locale);
});
