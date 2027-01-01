import assert from "node:assert/strict";
import { profile } from "../../../profile.ts";
import type { Tables } from "../decode/tables.ts";
import { evidence } from "./adapters.ts";
import type { NeighborEvidence, NeighborRecord } from "./types.ts";
import { nullableText } from "./observations.ts";

function readUnlocks(tables: Tables, id: number, records: NeighborEvidence[]) {
  return tables
    .rows(profile.roots.neighborUnlocks)
    .filter((row) => tables.uint(row, 1, 0) === id)
    .sort((a, b) => tables.id(a) - tables.id(b))
    .map((row, index) => {
      const value = {
        unlockLevel: tables.id(row),
        name: nullableText(tables, row, 3),
        description: nullableText(tables, row, 4),
      };
      for (const [field, columns] of [
        ["unlockLevel", [0]],
        ["name", [3]],
        ["description", [4]],
      ] as const)
        records.push({
          ...evidence(id ? "neighbors" : "commonUnlocks", String(id || value.unlockLevel), row, [
            ...columns,
          ]),
          fieldPath: id ? `abilities.${index}.${field}` : field,
          status: value[field] === null ? "absent" : "confirmed",
          reasonCode: value[field] === null ? "ability_field_not_configured" : null,
        });
      return { row, value };
    });
}

export function readCommonUnlocks(tables: Tables, records: NeighborEvidence[]) {
  return readUnlocks(tables, 0, records).map(({ row, value }) => {
    const unlocksExclusiveTitles = value.name === "专属称号";
    if (unlocksExclusiveTitles) assert.equal(value.description, "可获得友邻专属称号");
    records.push({
      ...evidence("commonUnlocks", String(value.unlockLevel), row, [0, 1, 3, 4]),
      fieldPath: "unlocksExclusiveTitles",
    });
    return { ...value, unlocksExclusiveTitles };
  });
}

export function readAbilities(
  tables: Tables,
  id: number,
  records: NeighborEvidence[],
): Pick<NeighborRecord, "abilities"> {
  const rows = tables
    .rows(profile.roots.neighborAbilityRequirements)
    .filter(
      (row) => tables.id(row) === id && tables.string(row, 4)?.startsWith(`NpcStar_Ability_${id}_`),
    );
  const unlocks = readUnlocks(tables, id, records).map(({ value }) => value);
  for (const row of rows) {
    const description = tables.text(row, 5);
    assert.ok(
      unlocks.some(
        ({ unlockLevel }) =>
          description === `亲密度达到${unlockLevel}级解锁` ||
          description === `亲密度达到${unlockLevel}级，完成后续对话解锁`,
      ),
      `Unknown ability requirement ${id}: ${description}`,
    );
  }
  const abilities = unlocks.map((unlock, index) => {
    const matches = rows.filter(
      (row) => tables.text(row, 5) === `亲密度达到${unlock.unlockLevel}级，完成后续对话解锁`,
    );
    assert.ok(
      matches.length <= 1,
      `Ambiguous additional ability requirement ${id}:${unlock.unlockLevel}`,
    );
    const row = matches[0];
    const fieldPath = `abilities.${index}.additionalRequirement`;
    if (!row) {
      records.push({
        collection: "neighbors",
        key: String(id),
        fieldPath,
        status: "absent",
        reasonCode: "no_additional_ability_requirement",
        source: {
          kind: "tableScan",
          table: profile.roots.neighborAbilityRequirements,
          file: "prepared/ed.obb",
        },
      });
      return { ...unlock, additionalRequirement: null };
    }
    const task = tables.string(row, 8);
    assert.ok(
      task && /^[1-9]\d*$/.test(task),
      `Expected dialogue task ${id}:${unlock.unlockLevel}`,
    );
    records.push({ ...evidence("neighbors", String(id), row, [0, 4, 5, 8]), fieldPath });
    return {
      ...unlock,
      additionalRequirement: { description: tables.text(row, 5)!, taskId: Number(task) },
    };
  });
  return { abilities };
}
