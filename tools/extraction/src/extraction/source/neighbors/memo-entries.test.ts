import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { expect, test } from "vite-plus/test";
import { profile } from "../../../profile.ts";
import type { BinDataAsset } from "../../types.ts";
import { readMemoEntries } from "./memo-entries.ts";

test("章节入口须属于章节，且恰有一个匹配角色和等级的亲密度条件", ({ onTestFinished }) => {
  const source = fs.mkdtempSync(path.join(os.tmpdir(), "loomix-memo-"));
  onTestFinished(() => fs.rmSync(source, { recursive: true, force: true }));
  const manifest: BinDataAsset[] = [];
  const write = (name: string, value: unknown) =>
    fs.writeFileSync(path.join(source, `${name}.json`), JSON.stringify(value));
  function asset(name: string, value: unknown) {
    manifest.push({
      Name: name,
      PathID: String(manifest.length + 1),
      Source: "bundle",
      file: `${name}.json`,
    });
    write(name, value);
  }
  const task = (chapter: number, id: number, npcConfigId: number, targetLevel: number) => ({
    id,
    name_l10n: { textId: `quest_chapter_${chapter}_task_${id}_0_name` },
    gettaskconditiontree: {
      childList: {
        isNot: false,
        nodeList: [
          { leaf: { isNot: false, checkInScene: {} } },
          { leaf: { isNot: false, npcFavorLevelUnlock: { npcConfigId, targetLevel } } },
        ],
      },
    },
  });
  for (const chapter of profile.friendshipChapters) {
    const ids = chapter.entries.map((_, index) => chapter.id * 1000 + index + 1);
    asset(chapter.asset, { id: chapter.id, alltaskid: ids });
    chapter.entries.forEach((name, index) =>
      asset(name, task(chapter.id, ids[index]!, chapter.npcId, index + 4)),
    );
  }
  write("bindata-manifest", manifest);
  const chapter = profile.friendshipChapters[0];
  const name = chapter.entries[0];
  const id = chapter.id * 1000 + 1;
  const entries = readMemoEntries(source);
  expect(entries).toHaveLength(15);
  expect(entries[0]?.sources[1]).toMatchObject({
    pointer: "/gettaskconditiontree/childList/nodeList/1/leaf/npcFavorLevelUnlock",
  });
  for (const [npc, level] of [
    [1019, 4],
    [chapter.npcId, 5],
  ] as const) {
    write(name, task(chapter.id, id, npc, level));
    expect(() => readMemoEntries(source)).toThrow("Friendship entry");
  }
  const duplicate = task(chapter.id, id, chapter.npcId, 4);
  duplicate.gettaskconditiontree.childList.nodeList.push(
    duplicate.gettaskconditiontree.childList.nodeList[1]!,
  );
  write(name, duplicate);
  expect(() => readMemoEntries(source)).toThrow("Expected one friendship gate");
  write(name, task(chapter.id, id, chapter.npcId, 4));
  write(chapter.asset, { id: chapter.id, alltaskid: [] });
  expect(() => readMemoEntries(source)).toThrow("member");
});
