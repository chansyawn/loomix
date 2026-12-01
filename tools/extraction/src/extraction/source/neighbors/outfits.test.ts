import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import { extractNeighborBundle } from "./extract.ts";
import {
  extractNeighbors,
  parseNeighborOutfitDatabase,
  verifyNeighborOutfit,
  verifyNeighbors,
} from "./index.ts";
import { neighborImagePaths } from "./schema.ts";
import { createFixture, fixtureRows, type FixtureRows } from "./fixtures/tables.ts";
import { readOutfits } from "../catalog/outfits.ts";
import { readNeighborOutfits } from "./outfits.ts";
import { verifyCatalogReferences } from "../../../verify/catalog-references.ts";
import { datasetFixture } from "../../../../../../packages/schema/tests/fixture.ts";

type Cell = FixtureRows[number][number][number];

function cells(length: number, fields: Readonly<Record<number, Cell>>): Cell[] {
  const row: Cell[] = Array.from({ length }, () => null);
  for (const [index, value] of Object.entries(fields)) row[Number(index)] = value;
  return row;
}

function outfitRows(): FixtureRows {
  const rows = fixtureRows();
  rows[327]!.push(
    cells(14, { 0: 60001, 1: { text: "玩家同款帽子" } }),
    cells(14, {
      0: 1160001,
      1: { text: "友邻同款帽子" },
      9: "蓝色;白色;蓝色",
      11: "毛线",
      12: "休闲",
    }),
    cells(14, { 0: 60002, 1: { text: "蛮蛮原生帽子" }, 13: "友邻专属" }),
  );
  for (const id of [1160001, 60002])
    rows[334]!.push(
      cells(28, {
        0: id,
        4: `UISprite/Load/Item/${id}_s`,
        5: `UISprite/Load/Item/${id}_b`,
        27: { text: "帽子描述" },
      }),
    );
  rows[429]!.push([5, null, null, null, { text: "头戴物" }]);
  rows[487]!.push(
    cells(8, {
      0: 1160001,
      2: 5001,
      3: "NpcOutfits/Small/1160001",
      4: "NpcOutfits/Medium/1160001",
      5: "NpcOutfits/Big/1160001",
      6: { byte: 1 },
      7: 60001,
    }),
    cells(8, { 0: 60002, 1: 11, 2: 5001, 3: "NpcOutfits/Small/60002", 7: 60003 }),
    cells(8, { 0: 1160002, 2: 5001, 3: "NpcOutfits/Small/1160002" }),
    cells(8, { 0: 60004, 1: 1014, 2: 5001, 3: "NpcOutfits/Small/60004" }),
    cells(8, { 0: 60005, 2: 5001, 3: "NpcOutfits/Small/60005" }),
  );
  return rows;
}

test("玩家同款区分无编号、编号找不到物品和对应物品已确认", ({ onTestFinished }) => {
  const rows = outfitRows();
  rows[487]!.push(cells(8, { 0: 60006, 1: 11, 2: 5001, 3: "NpcOutfits/Small/60006" }));
  rows[327] = [...rows[327]!.map((row) => row.slice(0, 2)), [60006, { text: "无同款帽子" }]];
  rows[334]!.push(cells(28, { 0: 60006, 5: "UISprite/60006" }));
  rows[730] = [[0]];
  const fixture = createFixture(rows);
  onTestFinished(fixture.cleanup);
  const { tables, tagIndex } = fixture.input;
  const clothing = readNeighborOutfits(tables, new Set([11]), [], []);
  const result = readOutfits(
    {
      tables,
      main: tables.byId(327),
      gameplayTags: { tags: [], index: tagIndex, sources: () => [] },
    },
    clothing.map(({ value }) => value),
    new Map(clothing.map(({ value, sources }) => [value.id, sources])),
    () => ({ use: "image" }),
  );
  const fields = result.proofs
    .filter((proof) => proof.field === "playerItemId")
    .map(({ id, field, ...proof }) => ({
      ...proof,
      entity: { collection: "catalog.items", id },
      fieldPath: field,
    }));
  assert.deepEqual(
    fields.map((proof) => proof.status),
    ["unresolved", "absent", "confirmed"],
  );
  const catalog = datasetFixture().catalog;
  catalog.items = result.items.map((item) => ({
    ...item,
    acquisitionHints: null,
    image: { assetId: "hat", variant: "icon" },
  }));
  const verify = () => verifyCatalogReferences(catalog, tables, fields);
  verify();
  fields[0]!.status = "absent";
  assert.throws(verify, /field evidence status/);
});

test("提取已确认的友邻服饰、玩家同款关系与配置表依据", (context) => {
  const fixture = createFixture(outfitRows());
  context.onTestFinished(fixture.cleanup);
  const { database, clothing, audit } = extractNeighborBundle(fixture.input);
  assert.deepEqual(
    clothing.map(({ id, relationship, neighborId }) => [id, relationship, neighborId]),
    [
      [60002, "neighbor-specific", 11],
      [1160001, "matching", null],
    ],
  );
  const matching = clothing[1]!;
  assert.equal(matching.playerItemId, 60001);
  assert.equal(matching.slotNameZh, "头戴物");
  assert.deepEqual(matching.bodyTypes, ["small", "medium", "big"]);
  const native = clothing[0]!;
  assert.equal(native.playerItemId, 60003);
  assert.deepEqual(
    audit.exclusions
      .filter((entry) => entry.kind === "outfit")
      .map(({ key, reason }) => [key, reason]),
    [
      ["1160002", "missing_explicit_player_counterpart"],
      ["60004", "not_in_allowlist"],
      ["60005", "unconfirmed_neighbor_association"],
    ],
  );
  assert.equal(audit.counts.outfits, 2);
  assert.equal(audit.counts.matchingOutfits, 1);
  assert.equal(audit.counts.neighborSpecificOutfits, 1);
  const proofs = audit.records.filter(
    (entry) => entry.collection === "outfits" && entry.key === "1160001",
  );
  assert.equal(proofs.length, 5);
  assert.deepEqual(
    [
      ...new Set(
        proofs.flatMap((entry) => (entry.source.kind === "table" ? [entry.source.table] : [])),
      ),
    ].sort((a, b) => a - b),
    [327, 334, 429, 487],
  );
  assert.ok(
    neighborImagePaths(database).every(
      (imagePath) => !clothing.some((item) => item.imagePath === imagePath),
    ),
  );
  verifyNeighbors(database, fixture.input);
  verifyNeighborOutfit({ source: database.source, items: clothing }, fixture.input);
});

test("outfit serialization is stable across row order and equivalent duplicate displays", (context) => {
  const rows = outfitRows();
  const first = createFixture(rows);
  rows[334]!.push([...rows[334]![0]!]);
  for (const records of Object.values(rows)) records.reverse();
  const second = createFixture(rows);
  context.onTestFinished(first.cleanup);
  context.onTestFinished(second.cleanup);
  assert.equal(
    JSON.stringify(extractNeighbors(first.input)),
    JSON.stringify(extractNeighbors(second.input)),
  );
});

const invalidSources: { name: string; change: (rows: FixtureRows) => void; error: RegExp }[] = [
  {
    name: "duplicate outfit ID",
    change: (rows) => {
      rows[487]!.push([...rows[487]![0]!]);
    },
    error: /Duplicate neighbor outfit/,
  },
  {
    name: "missing item",
    change: (rows) => {
      rows[327] = rows[327]!.filter((row) => row[0] !== 1160001);
    },
    error: /Missing neighbor outfit item/,
  },
  {
    name: "missing display",
    change: (rows) => {
      rows[334] = rows[334]!.filter((row) => row[0] !== 1160001);
    },
    error: /Missing neighbor outfit item/,
  },
  {
    name: "conflicting item reference",
    change: (rows) => {
      rows[327]!.push(cells(14, { 0: 1160001, 1: { text: "不同名称" } }));
    },
    error: /Conflicting/,
  },
  {
    name: "unknown slot",
    change: (rows) => {
      rows[487]![0]![2] = 9001;
    },
    error: /Unknown neighbor outfit slot/,
  },
  {
    name: "missing size models",
    change: (rows) => {
      rows[487]![0]!.splice(3, 3, null, null, null);
    },
    error: /Missing neighbor outfit models/,
  },
  {
    name: "changed flag width",
    change: (rows) => {
      rows[487]![0]![6] = 1;
    },
    error: /byte width/,
  },
];

for (const { name, change, error } of invalidSources)
  test(`rejects ${name} in outfit source tables`, (context) => {
    const rows = outfitRows();
    change(rows);
    const fixture = createFixture(rows);
    context.onTestFinished(fixture.cleanup);
    assert.throws(() => extractNeighbors(fixture.input), error);
  });

test("outfit validation and frozen-source verification reject incomplete or tampered records", (context) => {
  const fixture = createFixture(outfitRows());
  context.onTestFinished(fixture.cleanup);
  const bundle = extractNeighborBundle(fixture.input);
  const clothingData = {
    source: bundle.database.source,
    items: bundle.clothing,
  };
  for (const change of [
    (value: typeof clothingData) => {
      value.items[1]!.playerItemId = null;
    },
    (value: typeof clothingData) => {
      value.items[0]!.neighborId = null;
    },
    (value: typeof clothingData) => {
      value.items[0]!.neighborId = 999;
    },
    (value: typeof clothingData) => {
      value.items[0]!.bodyTypes = [];
    },
    (value: typeof clothingData) => {
      value.items.push(value.items[0]!);
    },
  ]) {
    const invalid = structuredClone(clothingData);
    change(invalid);
    assert.throws(() => {
      parseNeighborOutfitDatabase(invalid);
      verifyNeighborOutfit(invalid, fixture.input);
    });
  }
  const missing = structuredClone(clothingData);
  missing.items.pop();
  assert.throws(() => verifyNeighborOutfit(missing, fixture.input), /frozen sources/);
  const changed = structuredClone(clothingData);
  changed.items[1]!.nameZh = "其他服饰";
  assert.throws(() => verifyNeighborOutfit(changed, fixture.input), /frozen sources/);
});
