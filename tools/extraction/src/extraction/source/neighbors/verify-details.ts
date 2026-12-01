import assert from "node:assert/strict";
import type { Tables } from "../decode/tables.ts";
import type { NeighborDatabase } from "./types.ts";
import { profile } from "../../../profile.ts";

export function verifyNeighborDetails(database: NeighborDatabase, tables: Tables): void {
  const accepted = new Set(database.neighbors.map((neighbor) => neighbor.id));
  const tuples = (values: readonly (readonly (string | number | null)[])[]) =>
    values.map((value) => JSON.stringify(value)).sort();
  assert.deepEqual(
    tuples(
      database.neighbors.flatMap((neighbor) =>
        neighbor.house ? [[neighbor.id, neighbor.house.id]] : [],
      ),
    ),
    tuples(
      tables
        .rows(profile.roots.neighborHouses)
        .filter((row) => accepted.has(tables.uint(row, 2, 0)))
        .map((row) => [tables.uint(row, 2), tables.id(row)]),
    ),
    "Independent NPC/house links",
  );
  const houseIds = new Set(
    database.neighbors.flatMap((neighbor) => (neighbor.house ? [neighbor.house.id] : [])),
  );
  assert.deepEqual(
    tuples(
      database.neighbors.flatMap(
        (neighbor) =>
          neighbor.house?.stages.map((stage) => [
            neighbor.house!.id,
            stage.id,
            stage.level,
            stage.name,
          ]) ?? [],
      ),
    ),
    tuples(
      tables
        .rows(profile.roots.neighborHouseStages)
        .filter((row) => houseIds.has(tables.uint(row, 1, 0)))
        .map((row) => [
          tables.uint(row, 1),
          tables.id(row),
          tables.uint(row, 2),
          tables.text(row, 3),
        ]),
    ),
    "Independent house/stage links",
  );
  assert.deepEqual(
    tuples(
      database.neighbors.flatMap((neighbor) =>
        neighbor.abilities.map((ability) => [
          neighbor.id,
          ability.unlockLevel,
          ability.name,
          ability.description,
        ]),
      ),
    ),
    tuples(
      tables
        .rows(profile.roots.neighborUnlocks)
        .filter((row) => accepted.has(tables.uint(row, 1, 0)))
        .map((row) => [
          tables.uint(row, 1),
          tables.id(row),
          tables.text(row, 3),
          tables.text(row, 4),
        ]),
    ),
    "Independent ability links",
  );
  for (const neighbor of database.neighbors) {
    const row = tables.byId(profile.roots.neighborProfiles).get(neighbor.id)!;
    const month = tables.uint(row, 16),
      day = tables.uint(row, 17);
    assert.deepEqual(
      neighbor.profile.birthday,
      month === null || day === null ? null : { month, day },
      `Birthday ${neighbor.id}`,
    );
  }
}
