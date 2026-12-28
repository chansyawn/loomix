import assert from "node:assert/strict";
import { ContextSchema } from "@loomix/schema/common";
import type { Introduction } from "@loomix/schema/life-guide";
import type { FieldProvenance } from "../extraction/evidence/domain-schema.ts";
import { hashTextKey, type Tables } from "../extraction/source/decode/tables.ts";
import { textMapTranslator } from "../extraction/source/decode/textmap.ts";
import {
  dialogsSchema,
  introductionText,
} from "../extraction/source/life-guide/introduction-scope.ts";
import { guideBody, guideLabel } from "../extraction/source/life-guide/text.ts";
import { digest } from "../workflow/hashing.ts";

// 按原弹窗的节次验收，与提取端按正文键筛选相互独立。
const expected = new Map([
  [1, [1, 2, 3, 4]],
  [2, [1, 2, 3, 4, 5]],
  [3, [2, 3, 4, 5]],
  [4, [1, 2, 3]],
  [5, [1, 2]],
  [6, [1, 2, 3]],
  [7, [2]],
  [8, [2, 3, 4, 5]],
  [9, [2]],
  [10, [1, 2]],
  [12, [1, 2]],
  [14, [2]],
  [15, [1]],
  [16, [1, 2]],
  [18, [1]],
  [19, [1]],
  [25, [2]],
  [31, [1, 2, 3, 4, 5]],
  [32, [1]],
  [35, [1]],
  [36, [1]],
  [37, [1, 2]],
  [41, [1, 2]],
  [42, [1, 2, 9]],
  [51, [1, 2, 3]],
  [55, [1, 2]],
]);

// 同时核对所有语言的原文与摘录，客户端仅修复被舍弃的句子时也需要复核。
const excerptHashes = new Map([
  [2688815562, "3de9fb12cea2fbd4a8b9c3e07fe2fefe8f7e2d63d7ccea0669705aa0f1590dd5"],
  [2725526873, "24df8fc79989c7eacda0362d0b53b1d0b31f8ed77e58f4e94975b9c3b4c503de"],
  [1844251090, "c57a3689270161b9bdfdd303313a7cbe59fa13079a498a5f4985c0f3eec84930"],
  [3945510772, "ec7013f6f3439ab5d40e403713ad6c17caf58a446f7adaacec48f5eb36780482"],
]);

function verifyExcerpts(tables: Tables, entries: Introduction[]) {
  const translate = textMapTranslator(tables.reader);
  const sections = new Set(entries.flatMap((entry) => entry.sections.map(({ id }) => id)));
  for (const [id, expectedHash] of excerptHashes) {
    assert.ok(sections.has(id), `摘录的功能说明已移除 ${id}`);
    const entry = tables.textmap[id];
    const pairs = ContextSchema.shape.locale.options.map((locale) => {
      const raw = locale === "zh-CN" ? entry.nameZh : translate(entry, locale);
      assert.ok(raw, `缺少功能说明译文 ${locale}/${id}`);
      return [locale, raw, introductionText(raw, id, locale)];
    });
    assert.equal(digest(pairs), expectedHash, `请复核功能说明 ${id} 的各语言原文和摘录范围`);
  }
}

export function verifyIntroductions(
  tables: Tables,
  raw: unknown,
  entries: Introduction[],
  proofs: FieldProvenance[],
) {
  const dialogs = dialogsSchema.parse(raw);
  assert.deepEqual(
    entries.map(({ id }) => id),
    [...expected.keys()],
    "功能说明准入范围",
  );
  verifyExcerpts(tables, entries);
  const original = (key: string | null) => {
    const text = tables.key(key);
    assert.ok(text, `功能说明缺少原文 ${key}`);
    return text;
  };
  const sources = new Map(
    proofs.map((proof) => [`${proof.entity.id}/${proof.fieldPath}`, proof.sources]),
  );
  for (const entry of entries) {
    const { id } = entry;
    const { mainTitle, subIntroductionInfos } = dialogs[id];
    const positions = expected.get(id)!;
    assert.equal(entry.title, guideLabel(original(mainTitle.textId)));
    assert.equal(entry.sections.length, positions.length, `请复核功能说明 ${id} 的章节`);
    entry.sections.forEach((section, index) => {
      const position = positions[index] - 1;
      const { desc } = subIntroductionInfos[position];
      const heading = id === 8 ? 1 : position;
      const title = subIntroductionInfos[heading].title;
      if (heading !== position) assert.equal(subIntroductionInfos[position].title.textId, null);
      assert.equal(section.id, hashTextKey(desc.textId));
      assert.equal(section.title, guideLabel(original(title.textId)));
      const body = original(desc.textId);
      const text = excerptHashes.has(section.id)
        ? introductionText(body, section.id, "zh-CN")
        : body;
      assert.deepEqual(section.body, guideBody(text, section.id, "zh-CN", "keyboard"));
      assert.deepEqual(
        section.touch ?? section.body,
        guideBody(text, section.id, "zh-CN", "touch"),
      );
      for (const [field, pointer] of [
        ["title", `${heading}/title`],
        ["body", `${position}/desc`],
      ]) {
        const key = `${id}/sections.${index}.${field}`;
        const source = sources.get(key)?.find((item) => item.kind === "assetJson");
        assert.equal(
          source?.pointer,
          `/${id}/subIntroductionInfos/${pointer}/textId`,
          `功能说明来源 ${key}`,
        );
      }
    });
  }
  const guide = new Map(tables.rows(725).map((row) => [tables.uint(row, 1), tables.text(row, 12)]));
  const body = (id: number, index: number) =>
    original(dialogs[id].subIntroductionInfos[index].desc.textId);
  for (const [duplicate, owner] of [
    [11, 7],
    [30, 16],
  ]) {
    assert.equal(
      dialogs[duplicate].subIntroductionInfos[0].desc.textId,
      dialogs[owner].subIntroductionInfos[1].desc.textId,
      `请复核功能说明 ${duplicate} 的共用正文`,
    );
  }
  assert.equal(body(35, 1), guide.get(1112), "复核热度值说明");
  assert.equal(body(35, 2), guide.get(1113), "复核热度提升说明");
  assert.match(body(43, 0), /（test）/iu, "复核首充套装投放");
  assert.match(body(2, 3), /奇季星球远离后.*400.*700.*飞件/u, "复核旅行副卡转换时点");
  assert.match(guide.get(255) ?? "", /当日未卖出，可重复上下架/u, "复核寄售架下架条件");
  assert.match(body(25, 0), /工作人员.*\n.*所有服饰均通过【友邻服饰币】/u, "复核友邻衣橱弹窗");
  assert.match(guide.get(348) ?? "", /仅对种星人与友邻开放/u);
  assert.match(guide.get(349) ?? "", /等量碎钱换购/u);
  dialogs[42].subIntroductionInfos.forEach(({ title }, index) => {
    assert.match(
      original(title.textId),
      index < 2 ? /小栖地/u : /星蓝图/u,
      "复核小栖地与星蓝图分界",
    );
  });
  // 配肥弹窗与指南的两项分歧须分别复核，客户端修复任一项时应重新评估收录。
  assert.match(body(13, 0), /第二天将收获/u, "复核配肥收获时间");
  assert.match(body(13, 1), /食物类.*生长类.*\n.*植物类.*健壮类/u, "复核配肥原料方向");
  assert.match(guide.get(303) ?? "", /倒计时结束将收获/u);
  assert.match(guide.get(305) ?? "", /植物类.*生长类.*\n.*食物类.*健壮类/u);
}
