import assert from "node:assert/strict";
import type { LifeGuide } from "@loomix/schema/life-guide";
import type { ClientReadRecords } from "../extraction/model.ts";
import type { Tables } from "../extraction/source/decode/tables.ts";
import { guideBody, guideLabel } from "../extraction/source/life-guide/text.ts";

export function verifyLifeGuide(
  tables: Tables,
  guide: LifeGuide,
  observations: ClientReadRecords["lifeGuide"],
) {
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
  assert.deepEqual(
    ids(rows.filter((row) => tables.string(row, 14) && !excluded.includes(row))),
    observations.videos.map(({ recordId }) => recordId).sort(ascending),
    "生活指南视频来源覆盖",
  );
  const order = new Map<number, number>();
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
      const media = tables.string(entry, 13) || tables.string(entry, 14) ? entry : row;
      const reference = tables.string(media, 13);
      // 唯一已核对缺图的配置。新增缺口必须先核对完整索引。
      if (reference && !content.image)
        assert.equal(
          reference,
          "UISprite/Load/Teaching/Img_Teaching_Yohu_2",
          `复核生活指南配图 ${reference}`,
        );
      const video = observations.videos.find(({ recordId }) => recordId === tables.uint(media, 1));
      assert.equal(content.videoId, video?.id ?? null);
    }
  }
}
