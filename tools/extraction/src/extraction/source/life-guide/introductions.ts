import assert from "node:assert/strict";
import { isDeepStrictEqual } from "node:util";
import { z } from "zod";
import type { Introduction } from "@loomix/schema/life-guide";
import type { FieldProvenance } from "../../evidence/domain-schema.ts";
import { textSource } from "../../evidence/table.ts";
import type { readFixedConfig } from "../decode/config-assets.ts";
import { hashTextKey, type Tables } from "../decode/tables.ts";
import { guideBody, guideLabel } from "./text.ts";

const text = z.object({ textId: z.string().min(1), effects: z.tuple([]) });
export const dialogSchema = z.object({
  mainTitle: text,
  subIntroductionInfos: z.object({ title: text, desc: text }).array().min(1),
});

// 同一个 viewType 可由多个功能共用。按配置键和已核对的主题收录，新增内容先复核投放范围。
const approved = new Map([
  [1, "田地信息牌"],
  [2, "活动说明"],
  [4, "蔬果作物种子箱"],
  [5, "蔬果作物稻草人"],
  [6, "蔬果作物园玩法介绍"],
  [12, "生息值相关说明"],
  [18, "联机购物"],
  [31, "发型染色"],
  [32, "友邻衣橱"],
  [41, "装饰能力提升说明"],
  [42, "功能说明"],
  [55, "发型染色"],
]);

export function introductionBody(raw: string, id: number, locale: string) {
  const body = guideBody(raw, id, locale, "keyboard");
  const touch = guideBody(raw, id, locale, "touch");
  return { body, touch: isDeepStrictEqual(body, touch) ? null : touch };
}

export function readIntroductions(tables: Tables, asset: ReturnType<typeof readFixedConfig>) {
  const dialogs = z.record(z.string().regex(/^[1-9]\d*$/), z.unknown()).parse(asset.data);
  const excluded = Object.keys(dialogs)
    .map(Number)
    .filter((id) => !approved.has(id));
  const proofs: FieldProvenance[] = [];
  const data: Introduction[] = [];
  for (const [id, expected] of approved) {
    const dialog = dialogSchema.parse(dialogs[id]);
    function original(textId: string, pointer: string, fieldPath: string) {
      const key = hashTextKey(textId);
      const raw = tables.textmap[key]?.nameZh;
      assert.ok(raw && !/\[test\]|\(test\)/iu.test(raw), `功能说明缺失或未投放 ${id}/${textId}`);
      proofs.push({
        entity: { collection: "introductions", id },
        fieldPath,
        status: "confirmed",
        reasonCode: null,
        sources: [
          { ...asset.source, pointer: `/${id}/${pointer}/textId` },
          textSource(tables, key, raw),
        ],
        ruleId: "client.introduction.dialog_text",
      });
      return raw;
    }
    const title = guideLabel(original(dialog.mainTitle.textId, "mainTitle", "title"));
    assert.equal(title, expected, `功能说明主题已变化 ${id}`);
    // 小栖地说明后半部分是星蓝图教学，已有独立的图文指南。
    const entries =
      id === 42 ? dialog.subIntroductionInfos.slice(0, 2) : dialog.subIntroductionInfos;
    const sections = entries.map(({ title, desc }, index) => {
      const prefix = `subIntroductionInfos/${index}`;
      const sectionId = hashTextKey(desc.textId);
      const heading = original(title.textId, `${prefix}/title`, `sections.${index}.title`);
      const body = original(desc.textId, `${prefix}/desc`, `sections.${index}.body`);
      return {
        id: sectionId,
        title: guideLabel(heading),
        ...introductionBody(body, sectionId, "zh-CN"),
      };
    });
    data.push({ id, title, sections });
  }
  return { data, proofs, excluded };
}
