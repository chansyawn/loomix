import assert from "node:assert/strict";
import type { Dataset } from "@loomix/schema/dataset";
import type { Neighbor } from "@loomix/schema/neighbors";
import type { FieldProvenance } from "../extraction/evidence/domain-schema.ts";
import type { Tables } from "../extraction/source/decode/tables.ts";
import { neighborAllowlist } from "../extraction/source/neighbors/allowlist.ts";
import { bondBranches } from "../extraction/source/neighbors/upgrades.ts";
import type { MemoEntry } from "../extraction/source/neighbors/memo-entries.ts";
import type { TableRow } from "../extraction/types.ts";
import { profile } from "../profile.ts";

type Upgrade = Neighbor["upgrades"][number];
type Route = Upgrade["routes"][number];

function directRoute(tables: Tables, row: TableRow, id: number): Route {
  const task: unknown = JSON.parse(tables.string(row, 3)!);
  const condition = (
    task as { childList: { nodeList: { leaf: { taskStage?: { taskId: number } } }[] } }
  ).childList.nodeList[0]!.leaf;
  const branched = tables.uint(row, 2) !== null;
  if (!condition.taskStage) {
    assert.deepEqual(condition, {
      thresh: 1,
      npcStateCount: {
        npcCfgIdList: [id],
        watchingNpcStateList: ["NPC_STATE_IS_FINISH_SECOND_ENCOUNTER"],
      },
    });
    return { kind: "secondEncounter", route: branched ? "islet" : "default" };
  }
  const { taskId } = condition.taskStage;
  if (!branched) return { kind: "completeTask", route: "default", taskId };
  const branch = bondBranches.get(id);
  assert.ok(
    branch && (branch.homeTasks.includes(taskId) || taskId === branch.isletTask),
    `未知友邻分支任务 ${id}:${taskId}`,
  );
  return {
    kind: "completeTask",
    route: branch.homeTasks.includes(taskId) ? "homePlanet" : "islet",
    taskId,
  };
}

function bondEvidence(evidence: FieldProvenance[]) {
  const proofs = new Map(
    evidence.map((proof) => [
      `${proof.entity.collection}/${proof.entity.id}/${proof.fieldPath}`,
      proof,
    ]),
  );
  const origins = (id: number, field: string, common = false) => {
    const proof = proofs.get(`neighbors.${common ? "commonUnlocks" : "neighbors"}/${id}/${field}`);
    assert.ok(proof, `Missing bond evidence ${id}:${field}`);
    return proof.sources;
  };
  const hasRow = (id: number, field: string, row: TableRow, column: number, common = false) =>
    assert.ok(
      origins(id, field, common).some(
        (entry) =>
          entry.kind === "table" &&
          entry.table === row.root &&
          entry.rowOffset === row.rowOffset &&
          entry.fields.includes(column),
      ),
      `Bond source ${id}:${field}/${row.root}.${column}`,
    );
  return { origins, hasRow };
}

type BondEvidence = ReturnType<typeof bondEvidence>;

function verifyUnlocks(dataset: Dataset, tables: Tables, { hasRow }: BondEvidence) {
  const { commonUnlocks, neighbors } = dataset.neighbors;
  const unlockRows = (id: number) =>
    tables
      .rows(profile.roots.neighborUnlocks)
      .filter((row) => tables.uint(row, 1, 0) === id)
      .sort((first, second) => tables.id(first) - tables.id(second));
  const unlock = (row: TableRow) => ({
    unlockLevel: tables.id(row),
    name: tables.text(row, 3),
    description: tables.text(row, 4),
  });
  const common = unlockRows(0);
  assert.deepEqual(
    commonUnlocks,
    common.map((row) => ({
      ...unlock(row),
      unlocksExclusiveTitles: tables.text(row, 4) === "可获得友邻专属称号",
    })),
  );
  assert.equal(commonUnlocks.length, 8);
  for (const row of common) {
    for (const field of [0, 1, 3, 4])
      hasRow(tables.id(row), "unlocksExclusiveTitles", row, field, true);
    hasRow(tables.id(row), "unlockLevel", row, 0, true);
    hasRow(tables.id(row), "name", row, 3, true);
    hasRow(tables.id(row), "description", row, 4, true);
  }
  for (const neighbor of neighbors) {
    const { id } = neighbor;
    assert.deepEqual(
      neighbor.abilities.map(({ additionalRequirement: _requirement, ...value }) => value),
      unlockRows(id).map(unlock),
    );
    neighbor.abilities.forEach((ability, index) => {
      const field = `abilities.${index}.additionalRequirement`;
      if (id === 1018 && ability.unlockLevel === 4) {
        const rows = tables
          .rows(profile.roots.neighborAbilityRequirements)
          .filter(
            (row) =>
              tables.uint(row, 0) === id && tables.string(row, 4) === "NpcStar_Ability_1018_1",
          );
        assert.equal(rows.length, 1);
        const row = rows[0]!;
        assert.deepEqual(ability.additionalRequirement, {
          description: tables.text(row, 5),
          taskId: Number(tables.string(row, 8)),
        });
        assert.equal(ability.additionalRequirement?.taskId, 2047002);
        hasRow(id, field, row, 8);
      } else assert.equal(ability.additionalRequirement, null);
    });
  }
}

function verifyStories(neighbor: Neighbor, tables: Tables, { hasRow }: BondEvidence) {
  const id = neighbor.id;
  const stories = tables.rows(profile.roots.neighborStories).filter((row) => tables.id(row) === id);
  const first = stories
    .filter((row) => tables.uint(row, 3) === 1)
    .sort((left, right) => tables.uint(left, 1, 0) - tables.uint(right, 1, 0));
  assert.equal(neighbor.stories.length, first.length);
  neighbor.stories.forEach((story, index) => {
    const row = first[index]!;
    assert.equal(story.chapter, tables.uint(row, 1));
    assert.equal(story.unlockLevel, tables.uint(row, 10));
    assert.deepEqual(story.readingReward, {
      itemId: tables.uint(row, 8),
      quantity: tables.uint(row, 9),
    });
    assert.deepEqual(
      [story.unlockLevel, story.readingReward.itemId, story.readingReward.quantity],
      [story.chapter * 2, 200002, story.chapter * 100],
    );
    for (const [field, column] of [
      ["unlockLevel", 10],
      ["readingReward.itemId", 8],
      ["readingReward.quantity", 9],
    ] as const)
      hasRow(id, `stories.${index}.${field}`, row, column);
  });
}

function verifyUpgrades(
  neighbor: Neighbor,
  tables: Tables,
  entries: MemoEntry[],
  { origins, hasRow }: BondEvidence,
) {
  const id = neighbor.id;
  const direct = tables.rows(profile.roots.neighborUpgrades).filter((row) => tables.id(row) === id);
  assert.deepEqual(
    neighbor.upgrades.map((entry) => entry.targetLevel),
    [2, 3, 4, 5, 6, 7, 8],
  );
  neighbor.upgrades.forEach((upgrade, index) => {
    const field = `upgrades.${index}`;
    const rows = direct.filter((row) => tables.uint(row, 1) === upgrade.targetLevel - 1);
    if (rows.length) {
      assert.equal(upgrade.routes.length, rows.length);
      for (const row of rows) {
        const short = tables.text(row, 6);
        assert.equal(upgrade.memoTitle, upgrade.targetLevel === 2 ? null : short);
        const route = directRoute(tables, row, id);
        const routeIndex = upgrade.routes.findIndex((value) => value.route === route.route);
        assert.deepEqual(upgrade.routes[routeIndex], route);
        hasRow(id, `${field}.routes.${routeIndex}`, row, 3);
        hasRow(id, `${field}.targetLevel`, row, 1);
        hasRow(id, `${field}.memoTitle`, row, 6);
      }
      return;
    }
    const gate = entries.find(
      (entry) => entry.npcId === id && entry.targetLevel === upgrade.targetLevel,
    );
    assert.ok(gate, `Missing memo entry ${id}:${upgrade.targetLevel}`);
    assert.deepEqual(upgrade.routes, [{ route: "default", kind: "completeMemo" }]);
    const anchor = direct.find((row) => tables.uint(row, 1) === 2)!;
    const text = (column: number) =>
      tables.textmap[tables.uint(anchor, column, 0) + upgrade.targetLevel - 3]!;
    assert.equal(upgrade.memoTitle, text(6).nameZh);
    assert.equal(`完成${upgrade.memoTitle}后可升级`, text(5).nameZh);
    for (const column of [5, 6])
      hasRow(id, `${field}.memoTitle`, { root: 1, rowOffset: text(column).rowOffset }, 1);
    for (const source of gate.sources)
      for (const suffix of ["targetLevel", "memoTitle", "routes.0"])
        assert.ok(
          origins(id, `${field}.${suffix}`).some(
            (entry) =>
              source.kind === "assetJson" &&
              entry.kind === "assetJson" &&
              entry.pathId === source.pathId &&
              entry.source === source.source &&
              entry.file.replace(/^source\//, "") === source.file &&
              entry.pointer === source.pointer &&
              entry.sha256 === source.sha256,
          ),
        );
  });
}

export function verifyBond(
  dataset: Dataset,
  tables: Tables,
  entries: MemoEntry[],
  evidence: FieldProvenance[],
) {
  const { neighbors } = dataset.neighbors;
  const proofs = bondEvidence(evidence);
  assert.deepEqual(
    neighbors.map(({ id }) => id),
    neighborAllowlist.map(({ id }) => id),
  );
  verifyUnlocks(dataset, tables, proofs);
  const branched = neighbors.filter((neighbor) =>
    neighbor.upgrades.some(({ routes }) => routes.some(({ route }) => route !== "default")),
  );
  assert.deepEqual(
    new Set(branched.map(({ id }) => id)),
    new Set(bondBranches.keys()),
    "请复核友邻双路线映射",
  );
  for (const neighbor of neighbors) {
    verifyStories(neighbor, tables, proofs);
    verifyUpgrades(neighbor, tables, entries, proofs);
  }
  const upgrades = neighbors.flatMap((neighbor) => neighbor.upgrades);
  assert.deepEqual(
    [
      entries.length,
      upgrades.length,
      upgrades.filter((entry) => entry.memoTitle).length,
      upgrades.flatMap((entry) => entry.routes).length,
    ],
    [15, 77, 66, 81],
  );
  assert.deepEqual(
    [
      neighbors.flatMap((neighbor) => neighbor.abilities).length,
      neighbors.flatMap((neighbor) => neighbor.stories).length,
      neighbors.flatMap((neighbor) => neighbor.stories.flatMap((story) => story.paragraphs)).length,
    ],
    [
      profile.expectedNeighborDetails.abilities,
      profile.expectedNeighbors.stories,
      profile.expectedNeighbors.storyParagraphs,
    ],
  );
  const prefs = profile.expectedNeighborPreferences;
  for (const level of ["love", "favor", "dislike"] as const) {
    assert.equal(
      neighbors.flatMap((neighbor) => neighbor.gifts[level].itemIds).length,
      prefs.items[level],
    );
    assert.equal(
      neighbors.flatMap((neighbor) => neighbor.gifts[level].tagIds).length,
      prefs.tags[level],
    );
  }
  const outfits = dataset.catalog.items.filter((item) => item.kind === "neighborOutfit");
  assert.deepEqual(
    [
      outfits.length,
      outfits.filter((item) => item.playerItemId !== null && item.id >= 1_000_000).length,
    ],
    [profile.expectedNeighborOutfits.total, profile.expectedNeighborOutfits.matching],
  );
}
