import assert from "node:assert/strict";
import type { LifeGuide } from "@loomix/schema/life-guide";
import type { ClientReadRecords } from "../extraction/model.ts";
import type { Tables } from "../extraction/source/decode/tables.ts";
import { guideBody, guideLabel } from "../extraction/source/life-guide/text.ts";
import { fieldSource } from "../extraction/evidence/table.ts";
import type { EvidenceSource } from "../extraction/evidence/domain-schema.ts";
import { guideVideoUse, type ExtractedVideo } from "../extraction/videos/model.ts";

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
