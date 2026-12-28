import assert from "node:assert/strict";
import type { Introduction, LifeGuide } from "@loomix/schema/life-guide";
import { z } from "zod";
import type { ClientReadRecords } from "../extraction/model.ts";
import { hashTextKey, type Tables } from "../extraction/source/decode/tables.ts";
import { dialogSchema } from "../extraction/source/life-guide/introductions.ts";
import { guideBody, guideLabel } from "../extraction/source/life-guide/text.ts";
import { fieldSource } from "../extraction/evidence/table.ts";
import type { EvidenceSource } from "../extraction/evidence/domain-schema.ts";
import { guideVideoUse, type ExtractedVideo } from "../extraction/videos/model.ts";

export function verifyIntroductions(tables: Tables, raw: unknown, entries: Introduction[]) {
  const dialogs = z.record(z.string(), z.unknown()).parse(raw);
  const expected = new Map([
    [1, 4],
    [2, 5],
    [4, 3],
    [5, 2],
    [6, 3],
    [12, 2],
    [18, 1],
    [31, 5],
    [32, 1],
    [41, 2],
    [42, 2],
    [55, 2],
  ]);
  assert.deepEqual(
    entries.map(({ id }) => id),
    [...expected.keys()],
    "功能说明准入范围",
  );
  const original = (key: string) => {
    const text = tables.textmap[hashTextKey(key)]?.nameZh;
    assert.ok(text, `功能说明缺少原文 ${key}`);
    return text;
  };
  for (const entry of entries) {
    const { mainTitle, subIntroductionInfos } = dialogSchema.parse(dialogs[entry.id]);
    assert.equal(entry.title, guideLabel(original(mainTitle.textId)));
    assert.equal(
      entry.sections.length,
      expected.get(entry.id),
      `请复核功能说明 ${entry.id} 的章节`,
    );
    if (entry.id === 42) {
      const omitted = subIntroductionInfos.slice(entry.sections.length);
      assert.ok(
        entry.sections.every(({ title }) => title.includes("小栖地")) &&
          omitted.every(({ title }) => original(title.textId).includes("星蓝图")),
        "功能说明 42 的小栖地与星蓝图分界已变化，请复核收录范围",
      );
    }
    entry.sections.forEach((section, index) => {
      const { title, desc } = subIntroductionInfos[index];
      assert.equal(section.id, hashTextKey(desc.textId));
      assert.equal(section.title, guideLabel(original(title.textId)));
      assert.deepEqual(
        section.body,
        guideBody(original(desc.textId), section.id, "zh-CN", "keyboard"),
      );
      assert.deepEqual(
        section.touch ?? section.body,
        guideBody(original(desc.textId), section.id, "zh-CN", "touch"),
      );
    });
  }
  // 配肥弹窗与指南的两项分歧须分别复核，客户端修复任一项时应重新评估收录。
  const fertilizer = dialogSchema.parse(dialogs[13]).subIntroductionInfos;
  assert.match(original(fertilizer[0].desc.textId), /第二天将收获/u, "复核配肥收获时间");
  assert.match(
    original(fertilizer[1].desc.textId),
    /食物类.*生长类.*\n.*植物类.*健壮类/u,
    "复核配肥原料方向",
  );
  const guide = new Map(tables.rows(725).map((row) => [tables.uint(row, 1), row]));
  assert.match(tables.text(guide.get(303), 12) ?? "", /倒计时结束将收获/u);
  assert.match(tables.text(guide.get(305), 12) ?? "", /植物类.*生长类.*\n.*食物类.*健壮类/u);
}

export function verifyLifeGuide(
  tables: Tables,
  guide: LifeGuide,
  observations: ClientReadRecords["lifeGuide"],
  videos: readonly ExtractedVideo[],
) {
  const videoIds = new Map(videos.map(({ reference, sha256 }) => [reference, sha256]));
  const rows = tables.rows(725);
  const excluded = rows.filter((row) => tables.text(row, 12) === "[test]暂未投放此游戏");
  const defaults = rows.filter((row) => tables.uint(row, 15) === 1 && !excluded.includes(row));
  const ascending = (left: number, right: number) => left - right;
  const ids = (entries: typeof rows) =>
    entries.map((row) => tables.uint(row, 1, 0)).sort(ascending);
  assert.deepEqual(ids(excluded), [...observations.excluded].sort(ascending), "生活指南准入复核");
  assert.deepEqual(
    ids(defaults),
    guide.pages.map(({ id }) => id).sort(ascending),
    "生活指南分页覆盖",
  );
  const order = new Map<number, number>();
  const expectedVideos = new Map<
    string,
    {
      pageId: number;
      input: "keyboard" | "touch";
      reference: string;
      sources: EvidenceSource[];
    }
  >();
  for (const page of guide.pages) {
    const row = defaults.find((source) => tables.uint(source, 1) === page.id)!;
    assert.deepEqual(
      [page.categoryId, page.groupId, page.page],
      [0, 5, 10].map((field) => tables.uint(row, field)),
    );
    if (page.page === 1) {
      const rank = tables.uint(row, 6)!;
      assert.ok(rank >= (order.get(page.categoryId) ?? 0), "生活指南篇目顺序");
      order.set(page.categoryId, rank);
    }
    const touch = rows.find(
      (entry) =>
        tables.uint(entry, 15) === 2 &&
        [0, 5, 10].every((field) => tables.uint(entry, field) === tables.uint(row, field)),
    );

    for (const [entry, content, input] of [
      [row, page.keyboard, "keyboard"],
      [touch ?? row, page.touch ?? page.keyboard, "touch"],
    ] as const) {
      const body = tables.uint(entry, 12) ? entry : row;
      assert.deepEqual(
        content.body,
        guideBody(tables.text(body, 12)!, tables.uint(body, 1)!, "zh-CN", input),
        `生活指南正文分支不符 ${page.id}/${input}`,
      );
      assert.equal(content.title, guideLabel(tables.text(entry, 7)!));
      const video = tables.string(entry, 14) || tables.string(row, 14);
      assert.equal(
        content.video,
        video ? videoIds.get(video) : null,
        `生活指南视频内容与来源不符 ${page.id}/${input}`,
      );
      const reference = tables.string(entry, 13) || tables.string(row, 13);
      // 唯一已核对缺图的配置。新增缺口必须先核对完整索引。
      if (reference && !content.image)
        assert.equal(
          reference,
          "UISprite/Load/Teaching/Img_Teaching_Yohu_2",
          `复核生活指南配图 ${reference}`,
        );
    }

    const keyboardVideo = tables.string(row, 14) || null;
    if (keyboardVideo) {
      expectedVideos.set(guideVideoUse(page.id, "keyboard"), {
        pageId: page.id,
        input: "keyboard",
        reference: keyboardVideo,
        sources: [fieldSource(row, [1, 14, 15])],
      });
    }
    if (!touch) continue;
    const touchVideo = tables.string(touch, 14) || null;
    if (!page.touch) {
      assert.ok(
        !touchVideo || touchVideo === keyboardVideo,
        `生活指南触屏视频与键鼠不同但未展示触屏差异 ${page.id}: ${touchVideo}`,
      );
      continue;
    }
    const reference = touchVideo || keyboardVideo;
    if (!reference) continue;
    expectedVideos.set(guideVideoUse(page.id, "touch"), {
      pageId: page.id,
      input: "touch",
      reference,
      sources: touchVideo
        ? [fieldSource(touch, [1, 14, 15])]
        : [fieldSource(row, [1, 14, 15]), fieldSource(touch, [1, 14, 15])],
    });
  }
  const observedVideos = new Map(observations.videos.map((entry) => [entry.use, entry]));
  assert.equal(observedVideos.size, observations.videos.length, "生活指南视频用途重复");
  assert.deepEqual(
    [...observedVideos.keys()].sort(),
    [...expectedVideos.keys()].sort(),
    "生活指南视频用途覆盖",
  );
  for (const [use, expected] of expectedVideos) {
    const recorded = observedVideos.get(use)!;
    assert.deepEqual(
      { pageId: recorded.pageId, input: recorded.input, reference: recorded.reference },
      { pageId: expected.pageId, input: expected.input, reference: expected.reference },
      `生活指南视频路径 ${use}`,
    );
    assert.deepEqual(recorded.sources, expected.sources, `生活指南视频来源 ${use}`);
  }
}
