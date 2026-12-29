import assert from "node:assert/strict";
import type { Neighbors } from "@loomix/schema/neighbors";
import type { ThemeSeason } from "@loomix/schema/seasons";
import { profile } from "../../../profile.ts";
import type { EvidenceSource } from "../../evidence/domain-schema.ts";
import { fieldSource, textSource } from "../../evidence/table.ts";
import { seasonCalendarFile, type SeasonCalendarSource } from "../../external/season-calendar.ts";
import type { CatalogObservation, WithImageUses } from "../../model.ts";
import type { TableRow } from "../../types.ts";
import { plainText } from "../catalog/model.ts";
import { confirmedField, rewardReader } from "../catalog/rewards.ts";
import type { Tables } from "../decode/tables.ts";
import type { imageCollector } from "../images.ts";
import { readNeighborRewards } from "../neighbors/rewards.ts";

function idList(tables: Tables, row: TableRow, field: number) {
  const values = tables.string(row, field);
  if (!values) return [];
  assert.match(values, /^[1-9]\d*(,[1-9]\d*)*$/);
  return values.split(",").map(Number);
}

export function readSeasonRewards(
  tables: Tables,
  catalog: CatalogObservation,
  images: ReturnType<typeof imageCollector>,
  dates: SeasonCalendarSource,
  commonUnlocks: Neighbors["commonUnlocks"],
) {
  const rewards = rewardReader(tables, catalog, images);
  const { neighbors, rewardEvents } = readNeighborRewards(tables, catalog, rewards, commonUnlocks);
  const volumes = tables.byId(699);
  const chapters = tables.byId(700);
  const creatures = new Set(
    catalog.items.filter((item) => item.kind === "creature").map((item) => item.id),
  );
  const series = new Set(
    catalog.collections.filter((entry) => entry.memberKind === "creature").map((entry) => entry.id),
  );
  const data = tables.rows(693).map((row): WithImageUses<ThemeSeason> => {
    const id = tables.id(row);
    const eventId = tables.uint(row, 1, 0);
    const proof = (path: string, sources: EvidenceSource[]) =>
      rewards.proofs.push(confirmedField("themeSeasons", id, path, sources, "client.theme_season"));
    function number(field: number, path: string) {
      proof(path, [fieldSource(row, [field])]);
      return tables.uint(row, field, 0);
    }
    function text(entry: TableRow, field: number, path: string) {
      const value = plainText(tables.text(entry, field));
      assert.ok(value, `奇季 ${id} 缺少 ${path}`);
      proof(path, [fieldSource(entry, [field])]);
      return value;
    }
    function image(entry: TableRow, field: number, path: string, variant: "icon" | "illustration") {
      const use = images.configured(
        { kind: "themeSeason", id, field: path },
        tables.string(entry, field),
        variant,
        [fieldSource(entry, [field])],
        true,
        true,
      );
      return { use };
    }
    function passRewards(field: number, path: string) {
      proof(path, [fieldSource(row, [field])]);
      const values = tables.string(row, field);
      return values
        ? values.split(";").map((value) => {
            assert.match(value, /^[1-9]\d*:[1-9]\d*$/);
            const [itemId, quantity] = value.split(":").map(Number);
            return rewards.amount(itemId!, quantity!);
          })
        : [];
    }

    const dateIndex = dates.seasons.findIndex((entry) => entry.id === id);
    const date = dates.seasons[dateIndex];
    const announcement: EvidenceSource = {
      kind: "manual",
      file: seasonCalendarFile,
      pointer: `/seasons/${dateIndex}`,
      sha256: dates.sha256,
    };
    function quest(path: string, key?: number) {
      if (key === undefined) return null;
      const name = plainText(tables.textmap[key]?.nameZh);
      assert.ok(name, `奇季 ${id} 前置任务文本缺失：${key}`);
      proof(path, [announcement, textSource(tables, key, name)]);
      return name;
    }
    if (date) {
      assert.equal(date.eventId, eventId, `请复核奇季 ${id} 公告`);
      proof("calendar", [announcement]);
      proof("limitedTitleIds", [announcement]);
      if (date.endReturnItemId !== null) proof("endReturnItemId", [announcement]);
      if (date.postSeasonInvitation) proof("postSeasonInvitation", [announcement]);
    }
    const entries = tables
      .rows(profile.roots.content)
      .filter((entry) => tables.uint(entry, 24) === eventId);
    for (const entry of entries)
      assert.ok(
        creatures.has(tables.id(entry)) || series.has(tables.id(entry)),
        `请复核活动 ${eventId} 的新条目类型 ${tables.id(entry)}`,
      );
    function membership(path: string, ids: Set<number>) {
      const matched = entries.filter((entry) => ids.has(tables.id(entry)));
      proof(path, [fieldSource(row, [1]), ...matched.map((entry) => fieldSource(entry, [0, 24]))]);
      return matched.map((entry) => tables.id(entry));
    }
    const wonderRows = tables.rows(696).filter((entry) => tables.uint(entry, 1) === id);
    const wonderKeepsakes = wonderRows.map((entry) => ({
      id: tables.id(entry),
      cost: { itemId: tables.uint(entry, 3, 0), quantity: tables.uint(entry, 4, 0) },
      reward: rewards.amount(tables.uint(entry, 5, 0), tables.uint(entry, 6, 0)),
    }));
    proof("wonderKeepsakes", [
      fieldSource(row, [0]),
      ...wonderRows.map((entry) => fieldSource(entry, [0, 1, 3, 4, 5, 6])),
    ]);
    const sources: EvidenceSource[] = [fieldSource(row, [0])];
    const milestones = tables
      .rows(101)
      .filter((entry) => tables.uint(entry, 1) === id)
      .map((entry) => rewards.milestone(entry, sources))
      .sort((a, b) => a.threshold - b.threshold);
    proof("milestones", sources);
    proof("volumes", [fieldSource(row, [21])]);
    const story = idList(tables, row, 21).map((volumeId, i) => {
      const volume = volumes.get(volumeId);
      assert.ok(volume, `未知奇季卷 ${volumeId}`);
      const path = `volumes.${i}`;
      proof(`${path}.chapters`, [fieldSource(volume, [0, 3])]);
      return {
        id: volumeId,
        name: text(volume, 1, `${path}.name`),
        summary: text(volume, 2, `${path}.summary`),
        chapters: idList(tables, volume, 3).map((chapterId, j) => {
          const chapter = chapters.get(chapterId);
          assert.ok(chapter, `未知奇季章节 ${chapterId}`);
          const key = `${path}.chapters.${j}`;
          return {
            id: chapterId,
            name: text(chapter, 4, `${key}.name`),
            summary: text(chapter, 5, `${key}.summary`),
            cover: image(chapter, 6, `${key}.cover`, "illustration"),
          };
        }),
      };
    });
    proof("neighborIds", [fieldSource(row, [5])]);
    proof("eventId", [fieldSource(row, [1])]);
    return {
      id,
      eventId,
      name: text(row, 9, "name"),
      subtitle: text(row, 11, "subtitle"),
      image: image(row, 6, "image", "icon"),
      markImage: image(row, 32, "markImage", "icon"),
      calendar: date?.calendar ?? null,
      entryQuest: quest("entryQuest", date?.entryQuestTextId),
      storyQuest: quest("storyQuest", date?.storyQuestTextId),
      postSeasonInvitation: date?.postSeasonInvitation ?? null,
      endReturnItemId: date?.endReturnItemId ?? null,
      neighborIds: idList(tables, row, 5),
      regionId: number(18, "regionId"),
      currencyItemId: number(16, "currencyItemId"),
      bellItemId: number(17, "bellItemId"),
      passDescription: text(row, 19, "passDescription"),
      wonderPassRewards: passRewards(3, "wonderPassRewards"),
      dailyPassRewards: passRewards(4, "dailyPassRewards"),
      creatureIds: membership("creatureIds", creatures),
      collectionIds: membership("collectionIds", series),
      wonderKeepsakes,
      milestones,
      limitedTitleIds: date?.limitedTitleIds ?? [],
      volumes: story,
    };
  });
  for (const date of dates.seasons)
    assert.ok(
      data.some((entry) => entry.id === date.id),
      `公告引用未知奇季 ${date.id}`,
    );
  return {
    data,
    neighbors,
    rewardEvents,
    categoryRewards: rewards.categoryRewards,
    collections: rewards.collections,
    displays: [...rewards.displays.values()].sort((a, b) => a.id - b.id),
    proofs: rewards.proofs,
  };
}
