import assert from "node:assert/strict";
import { z } from "zod";
import { IdSchema } from "@loomix/schema/common";
import type { TableRow } from "../../types.ts";
import type { Tables } from "../decode/tables.ts";
import { evidence } from "./adapters.ts";
import type { MemoEntry } from "./memo-entries.ts";
import type { NeighborEvidence, NeighborRecord, NeighborEvidenceSource } from "./types.ts";
import { profile } from "../../../profile.ts";

type Upgrade = NeighborRecord["upgrades"][number];
type Route = Upgrade["routes"][number];
export const bondBranches = new Map([
  [1009, { homeVariant: 1, homeTasks: [10052, 10077], isletTask: 2010003 }],
  [1013, { homeVariant: 2, homeTasks: [12005, 12017], isletTask: 2009006 }],
]);
const leaf = z.union([
  z.strictObject({ taskStage: z.strictObject({ taskId: IdSchema }) }),
  z.strictObject({
    thresh: z.literal(1),
    npcStateCount: z.strictObject({
      npcCfgIdList: z.tuple([IdSchema]),
      watchingNpcStateList: z.tuple([z.literal("NPC_STATE_IS_FINISH_SECOND_ENCOUNTER")]),
    }),
  }),
]);
const condition = z.strictObject({
  childList: z.strictObject({ nodeList: z.tuple([z.strictObject({ leaf })]) }),
});

function readRoute(tables: Tables, row: TableRow, npcId: number): Route {
  const variant = tables.uint(row, 2);
  const value = condition.parse(JSON.parse(tables.string(row, 3) ?? "null")).childList.nodeList[0]
    .leaf;
  let route: Route["route"] = "default";
  if (variant !== null) {
    const branch = bondBranches.get(npcId);
    assert.ok(branch && (variant === 1 || variant === 2), `Unknown bond route ${npcId}:${variant}`);
    route = variant === branch.homeVariant ? "homePlanet" : "islet";
  }
  if ("taskStage" in value) return { route, kind: "completeTask", taskId: value.taskStage.taskId };
  assert.equal(value.npcStateCount.npcCfgIdList[0], npcId, `Second encounter owner ${npcId}`);
  return { route, kind: "secondEncounter" };
}

function memoTitle(short: string | null): string {
  assert.ok(short, `Missing bond memo title`);
  return short;
}

interface Reading {
  route: Route;
  title: string | null;
  levelSources: NeighborEvidenceSource[];
  routeSources: NeighborEvidenceSource[];
  titleSources: NeighborEvidenceSource[];
}

export function readUpgrades(
  tables: Tables,
  npcId: number,
  entries: MemoEntry[],
  records: NeighborEvidence[],
): Upgrade[] {
  const rows = tables
    .rows(profile.roots.neighborUpgrades)
    .filter((row) => tables.id(row) === npcId);
  const levels = new Map<number, Reading[]>();
  const proof = (row: TableRow, fields: number[]) =>
    evidence("neighbors", String(npcId), row, fields).source;
  const add = (level: number, reading: Reading) => {
    const previous = levels.get(level) ?? [];
    assert.ok(
      !previous.some((item) => item.route.route === reading.route.route),
      `Duplicate bond route ${npcId}:${level}`,
    );
    levels.set(level, [...previous, reading]);
  };
  for (const row of rows) {
    const target = tables.uint(row, 1, 0) + 1;
    assert.ok(target >= 2 && target <= 8, `Invalid target level ${npcId}:${target}`);
    const short = tables.text(row, 6);
    if (target === 2)
      assert.ok(
        short === null || short === "与友邻在星海再会",
        `Unexpected level 2 title ${npcId}`,
      );
    add(target, {
      route: readRoute(tables, row, npcId),
      title: target === 2 ? null : memoTitle(short),
      levelSources: [proof(row, [0, 1])],
      routeSources: [proof(row, [0, 1, 2, 3])],
      titleSources: [proof(row, [0, 1, 6])],
    });
  }
  for (const entry of entries.filter((value) => value.npcId === npcId)) {
    const { targetLevel, sources } = entry;
    if (levels.has(targetLevel)) continue;
    const anchors = rows.filter((row) => tables.uint(row, 1) === 2);
    assert.equal(anchors.length, 1, `Expected single level 3 anchor ${npcId}:${targetLevel}`);
    const anchor = anchors[0]!;
    const textAt = (field: number) => {
      const base = tables.uint(anchor, field);
      const text = base === null ? undefined : tables.textmap[base + targetLevel - 3];
      assert.ok(text?.nameZh, `Missing memo text ${npcId}:${targetLevel}:${field}`);
      return { text: text.nameZh, source: proof({ root: 1, rowOffset: text.rowOffset }, [1]) };
    };
    const long = textAt(5),
      short = textAt(6);
    const title = memoTitle(short.text);
    assert.equal(
      long.text,
      `完成${title}后可升级`,
      `Conflicting memo title ${npcId}:${targetLevel}`,
    );
    const titleSources = [proof(anchor, [0, 1, 5, 6]), long.source, short.source, ...sources];
    add(targetLevel, {
      route: { route: "default", kind: "completeMemo" },
      title,
      levelSources: sources,
      routeSources: titleSources,
      titleSources,
    });
  }
  return [...levels]
    .sort(([first], [second]) => first - second)
    .map(([targetLevel, readings], index) => {
      readings.sort((first, second) => first.route.route.localeCompare(second.route.route, "en"));
      const title = readings[0]!.title;
      const record = (field: string, sources: NeighborEvidenceSource[], absent = false) => {
        for (const source of sources)
          records.push({
            collection: "neighbors",
            key: String(npcId),
            fieldPath: `upgrades.${index}.${field}`,
            source,
            status: absent ? "absent" : "confirmed",
            reasonCode: absent ? "no_named_memo" : null,
          });
      };
      readings.forEach((reading, routeIndex) => {
        assert.equal(reading.title, title, `Inconsistent route titles ${npcId}:${targetLevel}`);
        record("targetLevel", reading.levelSources);
        record("memoTitle", reading.titleSources, title === null);
        record(`routes.${routeIndex}`, reading.routeSources);
      });
      return { targetLevel, memoTitle: title, routes: readings.map(({ route }) => route) };
    });
}
