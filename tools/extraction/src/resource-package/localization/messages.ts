import fs from "node:fs";
import path from "node:path";
import { translatedWebsiteLocales } from "@loomix/schema/website-resources";
import { Tables, hashTextKey } from "../../extraction/source/decode/tables.ts";
import { repoRoot } from "../../paths.ts";
import { readJson } from "../../workflow/json.ts";
import { atomicJson } from "../../workflow/manifest.ts";
import { messageSources, type MessageSource } from "./message-sources.ts";
import { clientTranslation } from "./text.ts";

const locales = ["zh-Hans", ...translatedWebsiteLocales] as const;
type MessageLocale = (typeof locales)[number];
type Messages = Record<string, string>;

export function projectMessages(
  read: (hash: number, locale: MessageLocale) => string | null | undefined,
  sources: Record<string, MessageSource> = messageSources,
) {
  return locales.map((locale) => {
    const messages: Messages = {};
    for (const [name, [key, original, parameters = []]] of Object.entries(sources)) {
      const hash = typeof key === "string" ? hashTextKey(key) : key;
      const address = `${locale}/${name} (${key})`;
      const text = read(hash, locale)
        ?.replace(/<\/?(?:size|color|style)(?:=[^>]+)?>/g, "")
        .replace(/(?:\\n|\r?\n)+/g, " ")
        .trim();
      if (!text || text === "[empty]") throw new Error(`缺少客户端文案：${address}`);
      if (locale === "zh-Hans" && text !== original)
        throw new Error(`客户端原文变化：${address} ${original} → ${text}`);
      const found = [...text.matchAll(/\[#(\d+)\]/g)].map((match) => match[1]!).sort();
      const expected = parameters.map((_, index) => String(index)).sort();
      if (found.join(",") !== expected.join(",") || /[<>{}[\]]/.test(text.replace(/\[#\d+\]/g, "")))
        throw new Error(`客户端占位符或标记异常：${address} ${text}`);
      messages[name] = text.replace(
        /\[#(\d+)\]/g,
        (_, index: string) => `{${parameters[Number(index)]}}`,
      );
    }
    // 土耳其语客户端在此处用的是来源句「从矿床获得」，目录标题需要动作名称。
    if (locale === "tr" && messages.handbook_mining) {
      if (messages.handbook_mining !== "Maden yatağından elde edilir")
        throw new Error("土耳其语敲矿原文已变化，请复核目录标题");
      messages.handbook_mining = "Madencilik";
    }
    if (locale === "vi" && messages.gift_love && messages.gift_favor) {
      if (messages.gift_love !== "Yêu Thích" || messages.gift_favor !== "Yêu Thích")
        throw new Error("越南语喜爱与好感原文已变化，请复核并移除不再需要的同名修正");
      messages.gift_favor = "Thích";
    }
    return { locale, messages };
  });
}

export function syncMessages(
  catalogs: ReturnType<typeof projectMessages>,
  write: boolean,
  directory = path.join(repoRoot, "apps/website/messages"),
) {
  const changes: string[] = [];
  const updates = [];
  for (const { locale, messages } of catalogs) {
    const manual = readJson<Messages>(path.join(directory, `${locale}.json`));
    const file = path.join(directory, "client", `${locale}.json`);
    const current = fs.existsSync(file) ? readJson<Messages>(file) : {};
    const previousCount = changes.length;
    for (const key of new Set([...Object.keys(messages), ...Object.keys(current)])) {
      if (Object.hasOwn(messages, key) && Object.hasOwn(manual, key))
        throw new Error(`网站与客户端文案重名：${locale}/${key}`);
      if (current[key] !== messages[key])
        changes.push(`${locale}/${key} ${current[key] ?? "∅"} → ${messages[key] ?? "∅"}`);
    }
    if (previousCount !== changes.length) updates.push({ file, messages });
  }
  if (changes.length && !write)
    throw new Error(`客户端文案与提取结果不一致，请运行 messages --write：\n${changes.join("\n")}`);
  if (write) for (const { file, messages } of updates) atomicJson(file, messages);
  return changes;
}

export function syncClientMessages(extractionDirectory: string, write: boolean) {
  const tables = new Tables(path.join(extractionDirectory, "source/prepared"));
  const { localized } = clientTranslation(tables, []);
  const catalogs = projectMessages((hash, locale) => {
    const entry = tables.textmap[hash];
    return locale === "zh-Hans" ? entry?.nameZh : localized(entry, locale);
  });
  const changes = syncMessages(catalogs, write);
  for (const change of changes) console.log(change);
  console.log(
    `客户端固定文案 ${Object.keys(messageSources).length} 项，${locales.length} 种语言，更新 ${changes.length} 条`,
  );
}
