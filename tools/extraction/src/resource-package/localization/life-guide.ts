import assert from "node:assert/strict";
import type { LifeGuide } from "@loomix/schema/life-guide";
import type { Tables } from "../../extraction/source/decode/tables.ts";
import { guideRows, guideText } from "../../extraction/source/life-guide/rows.ts";
import { guideLabel } from "../../extraction/source/life-guide/text.ts";
import type { clientTranslation, TranslationLocale } from "./text.ts";

export function guideTranslation(
  tables: Tables,
  localized: ReturnType<typeof clientTranslation>["localized"],
) {
  const { pages } = guideRows(tables);
  const byId = new Map(pages.map((pair) => [pair.keyboard.id, pair]));
  return (guide: LifeGuide, locale: TranslationLocale) => {
    const translate = (key: number) => localized(tables.textmap[key], locale);
    for (const category of guide.categories) {
      const first = pages.find(({ keyboard }) => keyboard.categoryId === category.id)!;
      const label = translate(first.keyboard.categoryKey);
      assert.ok(label, `缺少生活指南分类译文 ${locale}/${category.id}`);
      category.name = guideLabel(label);
    }
    for (const page of guide.pages) {
      const pair = byId.get(page.id)!;
      const text = guideText(pair, locale, translate);
      page.keyboard = { ...page.keyboard, ...text.keyboard };
      page.touch = text.hasTouch ? { ...(page.touch ?? page.keyboard), ...text.touch } : null;
    }
  };
}
