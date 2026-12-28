import assert from "node:assert/strict";
import { isDeepStrictEqual } from "node:util";
import type { Introduction } from "@loomix/schema/life-guide";
import type { FieldProvenance } from "../../evidence/domain-schema.ts";
import { textSource } from "../../evidence/table.ts";
import type { readFixedConfig } from "../decode/config-assets.ts";
import { hashTextKey, type Tables } from "../decode/tables.ts";
import { introductionText, reviewIntroductions } from "./introduction-scope.ts";
import { guideBody, guideLabel } from "./text.ts";

export function introductionBody(raw: string, id: number, locale: string) {
  const text = introductionText(raw, id, locale);
  const body = guideBody(text, id, locale, "keyboard");
  const touch = guideBody(text, id, locale, "touch");
  return { body, touch: isDeepStrictEqual(body, touch) ? null : touch };
}

export function readIntroductions(tables: Tables, asset: ReturnType<typeof readFixedConfig>) {
  const reviews = reviewIntroductions(tables, asset.data);
  const proofs: FieldProvenance[] = [];
  const data: Introduction[] = [];
  for (const dialog of reviews) {
    if (dialog.excluded) continue;
    const { id, titleKey } = dialog;
    function original(textId: string, pointer: string, fieldPath: string, excerpt?: string | null) {
      const key = hashTextKey(textId);
      const raw = tables.textmap[key]?.nameZh;
      assert.ok(
        raw && !/\[test\]|\(test\)|（test）/iu.test(raw),
        `功能说明缺失或未投放 ${id}/${textId}`,
      );
      proofs.push({
        entity: { collection: "introductions", id },
        fieldPath,
        status: "confirmed",
        reasonCode: null,
        sources: [
          { ...asset.source, pointer: `/${id}/${pointer}/textId` },
          textSource(tables, key, raw),
        ],
        ruleId: excerpt ? "client.introduction.excerpt" : "client.introduction.dialog_text",
      });
      return raw;
    }
    assert.ok(titleKey, `功能说明缺少主标题 ${id}`);
    const title = guideLabel(original(titleKey, "mainTitle", "title"));
    const sections: Introduction["sections"] = [];
    let heading: { key: string; pointer: string } | undefined;
    for (const [index, section] of dialog.sections.entries()) {
      if (section.excluded) continue;
      const source = `subIntroductionInfos/${index}`;
      const field = `sections.${sections.length}`;
      // 寄售规则的续行没有独立标题，标题和正文分别指回各自的原始位置。
      if (section.titleKey) heading = { key: section.titleKey, pointer: `${source}/title` };
      assert.ok(heading, `功能说明缺少小节标题 ${id}/${index}`);
      const sectionId = hashTextKey(section.bodyKey);
      const body = original(section.bodyKey, `${source}/desc`, `${field}.body`, section.excerpt);
      sections.push({
        id: sectionId,
        title: guideLabel(original(heading.key, heading.pointer, `${field}.title`)),
        ...introductionBody(body, sectionId, "zh-CN"),
      });
    }
    data.push({ id, title, sections });
  }
  return { data, proofs, reviews };
}
