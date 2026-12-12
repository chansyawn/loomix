import { expect, test } from "vite-plus/test";
import type { ContentContext } from "../context.ts";
import type { TableRow } from "../../../types.ts";
import { readPlantings } from "./read.ts";
import { plantingImageCandidates } from "./images.ts";

type Value = number | string | number[] | null;
interface FakeRow extends TableRow {
  values: Record<number, Value>;
}
function row(root: number, id: number, values: Record<number, Value> = {}): FakeRow {
  return { root, rowOffset: id * 10, values: { 0: id, ...values } };
}
function context(rows: FakeRow[], formalIds: number[]) {
  const tables = {
    rows: (root: number) => rows.filter((r) => r.root === root),
    byId: (root: number) =>
      new Map(rows.filter((r) => r.root === root).map((r) => [r.values[0], r])),
    id: (r: FakeRow) => r.values[0],
    uint: (r: FakeRow | undefined, f: number, fallback: number | null = null) =>
      typeof r?.values[f] === "number" ? r.values[f] : fallback,
    string: (r: FakeRow | undefined, f: number) =>
      typeof r?.values[f] === "string" ? r.values[f] : null,
    vector: (r: FakeRow | undefined, f: number) =>
      Array.isArray(r?.values[f]) ? r.values[f] : null,
    text: (r: FakeRow | undefined, f: number) => {
      if (f === 1 && r?.root === 327) return `物品${String(r.values[0])}`;
      return typeof r?.values[f] === "string" ? r.values[f] : null;
    },
    textmap: {},
  };
  return {
    tables,
    main: tables.byId(327),
    scope: { groups: new Map(formalIds.map((id) => [id, "plants.item"])) },
    resolveIcon: () => null,
  } as unknown as ContentContext;
}
const tree = () => [
  row(327, 30225, { 2: 77 }),
  row(327, 50260),
  row(327, 50261),
  row(327, 50193),
  row(343, 30225, { 1: "ITEM_USE_EFFECT_PLANT_TREE_SEEDLING", 2: "50260" }),
  row(723, 50260, { 2: 50261 }),
  row(723, 50261, { 2: 50193, 3: 2, 4: 4 }),
];

test("apple and ginkgo seeds retain explicit chains and unknown elapsed days", () => {
  for (const id of [30225, 30226]) {
    const rows = tree();
    rows[0] = row(327, id, { 2: 77 });
    rows[4] = row(343, id, { 1: "ITEM_USE_EFFECT_PLANT_TREE_SEEDLING", 2: "50260" });
    const result = readPlantings(context(rows, [50193]));
    expect(result.seeds.map((s) => s.id)).toEqual([id]);
    expect(result.growths[0]).toMatchObject({
      kind: "staged",
      stages: [
        { stageItemId: 50260, relatedPlantId: null },
        { stageItemId: 50261, relatedPlantId: null },
        { stageItemId: 50193, relatedPlantId: 50193 },
      ],
    });
    expect(result.investigation).toContainEqual(expect.objectContaining({ id: 50261 }));
  }
});

test("flowers connect to material IDs and shrubs retain stages after their formal plant", () => {
  const rows = tree();
  rows[4] = row(343, 30225, { 1: "ITEM_USE_EFFECT_PLANT_FIXED_SEEDLING", 2: "50260" });
  rows.push(row(327, 50199), row(245, 50193, { 1: 50199, 2: 50199 }));
  expect(readPlantings(context(rows, [50199])).growths[0].stages.at(-1)?.relatedPlantId).toBe(
    50199,
  );
  rows.push(row(327, 50236), row(723, 50193, { 2: 50236 }));
  const result = readPlantings(context(rows, [50193]));
  expect(result.growths[0].stages.map((stage) => stage.stageItemId)).toEqual([
    50260, 50261, 50193, 50236,
  ]);
  expect(result.growths[0].stages.at(-1)?.relatedPlantId).toBeNull();
});

test("seed exclusions distinguish missing, random and unrelated configurations", () => {
  const rows = [
    row(327, 1, { 2: 77 }),
    row(327, 2, { 2: 77 }),
    row(327, 3, { 2: 77 }),
    row(327, 100),
    row(343, 2, { 1: "ITEM_USE_EFFECT_PLANT_RANDOM_SEEDLING", 2: "100,101" }),
    row(343, 3, { 1: "ITEM_USE_EFFECT_PLANT_FIXED_SEEDLING", 2: "100" }),
  ];
  expect(readPlantings(context(rows, [])).exclusions.map((r) => r.reason)).toEqual([
    "missing_use_configuration",
    "random_planting_outside_scope",
    "no_formal_plant",
  ]);
});

test("plant chains reject cycles, missing targets, malformed effects and conflicting associations", () => {
  const cases = [
    [...tree(), row(723, 50193, { 2: 50260 })],
    tree().filter((r) => r.root !== 327 || r.values[0] !== 50261),
    tree().map((r) =>
      r.root === 343
        ? row(343, 30225, { 1: "ITEM_USE_EFFECT_PLANT_TREE_SEEDLING", 2: "50260,50261" })
        : r,
    ),
    tree().map((r) => (r.root === 343 ? row(343, 30225, { 1: "UNKNOWN", 2: "50260" }) : r)),
    [...tree(), row(327, 50199), row(245, 50193, { 1: 50199 })],
  ];
  for (const rows of cases) expect(() => readPlantings(context(rows, [50193, 50199]))).toThrow();
});

test("crop variants, regrowth and withered stages preserve their configured roles", () => {
  const rows = [
    row(327, 30213, { 2: 72 }),
    ...[1, 2, 3, 4].map((id) => row(327, id)),
    row(147, 30213, { 3: "DAILY", 4: [1], 5: 3, 6: [1], 8: [2, 3], 9: 4, 10: [11, 12] }),
    row(140, 2, { 1: 11, 2: "NORMAL", 3: "NORMAL" }),
    row(140, 3, { 1: 12, 2: "GIANT", 3: "GIANT" }),
  ];
  const result = readPlantings(context(rows, [11, 12]));
  expect(result.growths[0]).toMatchObject({
    kind: "crop",
    initialStageIds: [1],
    regrowthStageIds: [1],
    matureStages: [{ stageId: 2 }, { stageId: 3 }],
    witheredStageId: 4,
    harvestCount: 3,
  });
  expect(result.growths[0].stages.map((s) => s.relatedPlantId)).toEqual([null, 11, 12, null]);
  rows[6] = row(140, 2, { 1: 99 });
  expect(() => readPlantings(context(rows, [11, 12]))).toThrow();
});

test("unconfigured images produce no candidates without inventing replacements", () => {
  const ctx = context(tree(), [50193]);
  const images = plantingImageCandidates(ctx, readPlantings(ctx));
  expect(images.seeds).toEqual([]);
  expect(images.stages).toEqual([]);
  expect(images.audit.every((entry) => entry.reason === "missing_display_row")).toBe(true);
});

test.each([null, [], [1]].map((vector) => ({ vector })))(
  "作物再生向量 $vector 保留配置状态及来源",
  ({ vector }) => {
    const rows = [
      row(327, 100),
      row(327, 1),
      row(147, 100, { 4: [1], 5: 1, 6: vector, 8: [1], 10: [11] }),
      row(140, 1, { 1: 11 }),
    ];
    const { evidence } = readPlantings(context(rows, [11]));
    expect(evidence.find((entry) => entry.field === "regrowthStageIds")).toMatchObject({
      value: vector,
      status: vector === null ? "absent" : "confirmed",
      ...(vector === null ? { reason: "regrowth_stages_not_configured" } : {}),
      sources: [{ table: 147, row: 100, fields: [0, 6] }],
    });
  },
);

test("image audits distinguish missing rows, empty configuration and unmatched resource references", () => {
  const ctx = context(
    [
      ...tree(),
      row(334, 30225, { 4: "UISprite/missing", 15: 2, 27: "苹果树种子说明" }),
      row(334, 50260),
    ],
    [50193],
  );
  const plants = readPlantings(ctx);
  expect(plants.seeds[0]).toMatchObject({ description: "苹果树种子说明", rarity: 2 });
  expect(plants.evidence.find(({ field }) => field === "rarity")?.sources).toMatchObject([
    { table: 334, row: 30225, fields: [0, 15] },
  ]);
  const audit = plantingImageCandidates(ctx, plants).audit;
  expect(audit.find((entry) => entry.id === 30225)).toMatchObject({
    reason: "no_exact_indexed_image_match",
    references: [{ reference: null }, { reference: "UISprite/missing", match: null }],
  });
  expect(audit.find((entry) => entry.id === 50260)?.reason).toBe("image_not_configured");
  expect(audit.find((entry) => entry.id === 50261)?.reason).toBe("missing_display_row");
});
