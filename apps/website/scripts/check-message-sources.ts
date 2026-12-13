import { readFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import { locales } from "../src/features/localization/locales.ts";

type Catalog = Record<string, unknown>;

export function checkMessageSources(
  languages: readonly string[],
  read: (locale: string, source: string) => Catalog,
) {
  const messages = new Map<string, { source: string; repeated: string }>();
  for (const locale of languages) {
    for (const source of ["messages", "messages/client"]) {
      for (const [key, text] of Object.entries(read(locale, source))) {
        if (typeof text !== "string") throw new Error(`界面译文必须是字符串：${locale}/${key}`);
        if (/\$\{|\\n|<\/?[a-z][^>]*>/i.test(text) || /[{}]/.test(text.replace(/\{\w+\}/g, "")))
          throw new Error(`界面译文含代码或未处理的标记：${locale}/${key}`);
        if (
          source === "messages" &&
          !/^(zh|ja)(-|$)/.test(locale) &&
          /\p{Script=Han}{2,}/u.test(text)
        )
          throw new Error(`网站译文疑似残留中文：${locale}/${key}`);
        const inputs = (text.match(/\{\w+\}/g) ?? []).sort();
        const repeated = inputs.filter((input, index) => input === inputs[index - 1]).join("");
        const expected = messages.get(key);
        if (!expected) messages.set(key, { source, repeated });
        else if (expected.source !== source) throw new Error(`界面译文来源冲突：${locale}/${key}`);
        else if (expected.repeated !== repeated)
          throw new Error(`界面译文占位符重复次数不一致：${locale}/${key}`);
      }
    }
  }
}

if (import.meta.main) {
  const settings = JSON.parse(
    readFileSync(new URL("../project.inlang/settings.json", import.meta.url), "utf8"),
  );
  if (
    settings.baseLocale !== locales[0] ||
    !isDeepStrictEqual(new Set(settings.locales), new Set(locales))
  )
    throw new Error("inlang 项目与网站的界面语言不一致");
  checkMessageSources(locales, (locale, source) =>
    JSON.parse(readFileSync(new URL(`../${source}/${locale}.json`, import.meta.url), "utf8")),
  );
}
