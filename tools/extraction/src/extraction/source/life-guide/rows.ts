import assert from "node:assert/strict";
import { isDeepStrictEqual } from "node:util";
import type { GuideInput } from "@loomix/schema/life-guide";
import { profile } from "../../../profile.ts";
import type { FileHash } from "../../../workflow/hashing.ts";
import { groupBy } from "../../../workflow/group-by.ts";
import type { TableRow } from "../../types.ts";
import type { Tables } from "../decode/tables.ts";
import { guideBody, guideLabel } from "./text.ts";

export const guideTable = 725;
const notReleased = "[test]暂未投放此游戏";

function record(tables: Tables, row: TableRow) {
  function number(field: number) {
    const value = tables.uint(row, field);
    assert.ok(value, `生活指南缺少正整数 ${row.rowOffset}/${field}`);
    return value;
  }
  const id = number(1);
  const device = number(15);
  const title = tables.text(row, 7);
  const icon = tables.string(row, 3);
  const category = tables.text(row, 2);
  const body = tables.text(row, 12);
  const image = tables.string(row, 13) || null;
  const video = tables.string(row, 14) || null;
  assert.ok(device === 1 || device === 2, `未知生活指南设备 ${id}`);
  assert.ok(title && category && icon, `生活指南缺少分类或标题 ${id}`);
  assert.ok(body || (device === 2 && !tables.uint(row, 12)), `生活指南正文缺失 ${id}`);
  assert.ok(!(image && video), `生活指南媒体冲突 ${id}`);
  const unknownTag = /\[(?!LAYOUT_|key_display:|keymouse_img:)/u;
  if (unknownTag.test(title) || (body && body !== notReleased && unknownTag.test(body)))
    throw new Error(`复核生活指南未知标记 ${id}`);
  return {
    row,
    id,
    device,
    categoryId: number(0),
    groupId: number(5),
    page: number(10),
    order: number(6),
    category,
    icon,
    title,
    body,
    image,
    video,
    categoryKey: number(2),
    titleKey: number(7),
    bodyKey: tables.uint(row, 12, 0),
  };
}

export type GuideRecord = ReturnType<typeof record>;
export type GuidePair = { keyboard: GuideRecord; touch: GuideRecord | null };

export function groupGuideRecords(records: GuideRecord[]) {
  const ids = new Set(records.map(({ id }) => id));
  assert.equal(ids.size, records.length, "生活指南记录 ID 重复");
  const excluded: number[] = [];
  const articles: GuidePair[][] = [];
  for (const [group, members] of groupBy(
    records,
    (entry) => `${entry.categoryId}/${entry.groupId}`,
  )) {
    const pages: GuidePair[] = [];
    const byPage = groupBy(members, (entry) => entry.page);
    for (let i = 1; i <= byPage.size; i++) {
      const versions = byPage.get(i);
      assert.ok(versions, `生活指南断页 ${group}/${i}`);
      const keyboard = versions.find((entry) => entry.device === 1);
      const touch = versions.find((entry) => entry.device === 2) ?? null;
      assert.ok(
        keyboard && versions.length === (touch ? 2 : 1),
        `生活指南分页重复或缺少默认页 ${group}/${i}`,
      );
      pages.push({ keyboard, touch });
    }
    if (members.some((entry) => entry.body === notReleased)) {
      assert.ok(
        members.every((entry) => entry.body === notReleased),
        `生活指南篇内部分页未投放 ${group}`,
      );
      excluded.push(...members.map((entry) => entry.id));
    } else articles.push(pages);
  }
  articles.sort(
    ([a], [b]) =>
      a.keyboard.categoryId - b.keyboard.categoryId ||
      a.keyboard.order - b.keyboard.order ||
      a.keyboard.groupId - b.keyboard.groupId,
  );
  return { pages: articles.flat(), excluded };
}

export function guideRows(tables: Tables) {
  const records = tables.rows(guideTable).map((row) => record(tables, row));
  assert.ok(records.length, "生活指南配置为空");
  return { ...groupGuideRecords(records), records };
}

export function guideVideoReferences(pages: GuidePair[], files: readonly FileHash[]) {
  const byPath = new Map(files.map((file) => [file.path.toLowerCase(), file]));
  return pages.flatMap(({ keyboard, touch }) =>
    [keyboard, touch].flatMap((entry) => {
      if (!entry?.video) return [];
      const relative = `GenerateAssets/VideoAssets/${entry.video}`;
      const find = (scope: string) =>
        byPath.get(`${profile.paths.gameRoot}/${scope}/${relative}`.toLowerCase());
      const file = find("Persistent") ?? find("StreamingAssets");
      assert.ok(file, `缺少客户端视频 ${relative}`);
      const input: GuideInput = entry.device === 1 ? "keyboard" : "touch";
      return [
        {
          id: file.sha256,
          path: file.path,
          bytes: file.bytes,
          recordId: entry.id,
          pageId: keyboard.id,
          title: guideLabel(entry.title),
          page: entry.page,
          input,
        },
      ];
    }),
  );
}

export function guideText(
  { keyboard, touch }: GuidePair,
  locale: string,
  translate: (key: number) => string | null,
) {
  const required = (key: number) => {
    const value = translate(key);
    assert.ok(value, `生活指南缺少译文 ${locale}/${keyboard.id}/${key}`);
    return value;
  };
  const body = touch?.bodyKey ? touch : keyboard;
  const base = {
    title: guideLabel(required(keyboard.titleKey)),
    body: guideBody(required(keyboard.bodyKey), keyboard.id, locale, "keyboard"),
  };
  const mobile = {
    title: guideLabel(required(touch?.titleKey ?? keyboard.titleKey)),
    body: guideBody(required(body.bodyKey), body.id, locale, "touch"),
  };
  const media = touch?.image || touch?.video ? touch : keyboard;
  const hasTouch =
    media.image !== keyboard.image ||
    media.video !== keyboard.video ||
    !isDeepStrictEqual(base, mobile);
  return { keyboard: base, touch: mobile, hasTouch };
}
