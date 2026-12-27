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
import { datasetFixture, material } from "../../../../../../packages/schema/tests/fixture.ts";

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
    cells(14, { 0: 60009, 1: { text: "非服饰物品" } }),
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
        4: id === 60002 ? "UISprite/Load/Item/Cloud" : `UISprite/Load/Item/${id}_s`,
        5: id === 60002 ? "UISprite/Load/Item/Cloud" : `UISprite/Load/Item/${id}_b`,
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
    cells(8, { 0: 1160003, 1: 11, 7: 60009 }),
    cells(8, { 0: 1160004, 1: 1014, 7: 60001 }),
    cells(8, { 0: 60005, 2: 5001, 3: "NpcOutfits/Small/60005" }),
    cells(8, { 0: 60008, 1: 11, 7: 60001 }),
  );
  return rows;
}

function outfitFixture(rows = outfitRows(), wardrobeIds = [60002, 60005, 1160004]) {
  const fixture = createFixture(rows);
  fixture.input.outfitAdmission = {
    wardrobeItemIds: new Set(wardrobeIds),
    playerClothingIds: new Set([60001]),
  };
  return fixture;
}

test("同款证据保留未解析和不符合准入的原始物品编号", ({ onTestFinished }) => {
  const rows = outfitRows();
  rows[487]!.push(cells(8, { 0: 60006, 1: 11, 2: 5001, 3: "NpcOutfits/Small/60006" }));
  rows[487]![3]![2] = 5001;
  rows[487]![3]![3] = "NpcOutfits/Small/1160003";
  rows[327] = [
    ...rows[327]!.map((row) => row.slice(0, 2)),
    [60006, { text: "无同款帽子" }],
    [1160003, { text: "衣橱帽子" }],
  ];
  rows[334]!.push(
    cells(28, { 0: 60006, 5: "UISprite/60006" }),
    cells(28, { 0: 1160003, 5: "UISprite/1160003" }),
  );
  rows[730] = [[0]];
  const fixture = outfitFixture(rows, [60002, 60006, 1160003]);
  onTestFinished(fixture.cleanup);
  const { tables, tagIndex, outfitAdmission } = fixture.input;
  const outfits = readNeighborOutfits(tables, new Set([11]), outfitAdmission, [], []);
  const result = readOutfits(
    {
      tables,
      main: tables.byId(327),
      gameplayTags: { tags: [], index: tagIndex, names: new Map(), sources: () => [] },
    },
    outfits.map(({ value }) => value),
    new Map(outfits.map(({ value, sources }) => [value.id, sources])),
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
    fields.map(({ status, reasonCode }) => [status, reasonCode]),
    [
      ["unresolved", "player_item_id_unresolved"],
      ["absent", "not_configured"],
      ["confirmed", null],
      ["unresolved", "player_item_id_outside_matching_scope"],
    ],
  );
  assert.deepEqual(
    result.items.map(({ playerItemId }) => playerItemId),
    [null, null, 60001, null],
  );
  assert.ok(
    fields[3]!.sources.some((source) => source.kind === "table" && source.rawUint === 60009),
  );
  const catalog = datasetFixture().catalog;
  catalog.items = result.items.map((item) => ({
    ...item,
    acquisitionHints: null,
    image: { assetId: "hat", variant: "icon" },
  }));
  catalog.items.push({ ...material(60001), kind: "clothing" }, material(60009));
  const verify = () => verifyCatalogReferences(catalog, tables, fields);
  verify();
  fields[0]!.status = "absent";
  assert.throws(verify, /field provenance status/);
});

test("提取已确认的友邻服饰、玩家同款关系与配置表依据", (context) => {
  const fixture = outfitFixture();
  context.onTestFinished(fixture.cleanup);
  const { database, outfits, audit } = extractNeighborBundle(fixture.input);
  assert.deepEqual(
    outfits.map(({ id, relationship, neighborId }) => [id, relationship, neighborId]),
    [
      [60002, "neighbor-specific", 11],
      [1160001, "matching", null],
    ],
  );
  const matching = outfits[1]!;
  assert.equal(matching.playerItemId, 60001);
  assert.equal(matching.slotNameZh, "头戴物");
  assert.deepEqual(matching.bodyTypes, ["small", "medium", "big"]);
  const native = outfits[0]!;
  assert.equal(native.playerItemId, null);
  assert.equal(native.imagePath, "UISprite/Load/Item/Cloud");
  assert.deepEqual(
    audit.exclusions
      .filter((entry) => entry.kind === "outfit")
      .map(({ key, reason }) => [key, reason]),
    [
      ["1160002", "no_wardrobe_delivery_or_player_counterpart"],
      ["1160003", "no_wardrobe_delivery_or_player_counterpart"],
      ["1160004", "not_in_allowlist"],
      ["60005", "no_wardrobe_delivery_or_player_counterpart"],
      ["60008", "no_wardrobe_delivery_or_player_counterpart"],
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
      (imagePath) => !outfits.some((item) => item.imagePath === imagePath),
    ),
  );
  verifyNeighbors(database, fixture.input);
  verifyNeighborOutfit({ source: database.source, items: outfits }, fixture.input);
});

test("outfit serialization is stable across row order and equivalent duplicate displays", (context) => {
  const rows = outfitRows();
  const first = outfitFixture(rows);
  rows[334]!.push([...rows[334]![0]!]);
  for (const records of Object.values(rows)) records.reverse();
  const second = outfitFixture(rows);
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
    const fixture = outfitFixture(rows);
    context.onTestFinished(fixture.cleanup);
    assert.throws(() => extractNeighbors(fixture.input), error);
  });

test("outfit validation and frozen-source verification reject incomplete or tampered records", (context) => {
  const fixture = outfitFixture();
  context.onTestFinished(fixture.cleanup);
  const bundle = extractNeighborBundle(fixture.input);
  const outfitData = {
    source: bundle.database.source,
    items: bundle.outfits,
  };
  for (const change of [
    (value: typeof outfitData) => {
      value.items[1]!.playerItemId = null;
    },
    (value: typeof outfitData) => {
      value.items[0]!.neighborId = null;
    },
    (value: typeof outfitData) => {
      value.items[0]!.neighborId = 999;
    },
    (value: typeof outfitData) => {
      value.items[0]!.bodyTypes = [];
    },
    (value: typeof outfitData) => {
      value.items.push(value.items[0]!);
    },
  ]) {
    const invalid = structuredClone(outfitData);
    change(invalid);
    assert.throws(() => {
      parseNeighborOutfitDatabase(invalid);
      verifyNeighborOutfit(invalid, fixture.input);
    });
  }
  const missing = structuredClone(outfitData);
  missing.items.pop();
  assert.throws(() => verifyNeighborOutfit(missing, fixture.input), /frozen sources/);
  const changed = structuredClone(outfitData);
  changed.items[1]!.nameZh = "其他服饰";
  assert.throws(() => verifyNeighborOutfit(changed, fixture.input), /frozen sources/);
});
