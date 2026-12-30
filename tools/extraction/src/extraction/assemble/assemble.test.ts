import { expect, test } from "vite-plus/test";
import {
  collection,
  material,
  plant,
  reference,
} from "../../../../../packages/schema/tests/fixture.ts";
import { parseFlowerBreeding } from "../external/flower-breeding.ts";
import { clientReadRecordsFixture } from "../fixtures/client-read-records.ts";
import { emptyFlowerBreeding } from "../fixtures/flower-breeding.ts";
import { assemble } from "./index.ts";
import { objectIdentity } from "../images/model.ts";
import type { ImageNeed, ImageObject } from "../images/model.ts";
import type { AcquisitionHints } from "../source/catalog/acquisition-hints.ts";
import { profile } from "../../profile.ts";

const object: ImageObject = {
  key: objectIdentity("a".repeat(64), "Sprite", "1"),
  packageSha256: "a".repeat(64),
  source: "fixture.blk",
  assetType: "Sprite",
  pathId: "1",
  container: "fixture",
  resourceName: "Fixture",
};
const original = {
  object: object.key,
  file: `originals/${"b".repeat(64)}.png`,
  sha256: "b".repeat(64),
  width: 20,
  height: 20,
};
const need = (
  kind: ImageNeed["owner"]["kind"],
  id: number,
  variant: ImageNeed["variant"],
): ImageNeed => ({
  id: `${kind}:${id}:image`,
  owner: { kind, id, field: "image" },
  variant,
  required: false,
  references: ["UISprite/Fixture"],
  candidates: [{ object: object.key, reference: "UISprite/Fixture", rank: 0 }],
  sources: [{ kind: "table", file: "prepared/ed.obb", table: 325, rowOffset: 2, fields: [5] }],
  reason: "unconfigured",
});

test("客户端修订变化时复用同一份花卉配方输入", () => {
  const observations = clientReadRecordsFixture();
  observations.imageObjects = [object];
  observations.imageNeeds = [
    need("item", 1, "icon"),
    need("item", 2, "icon"),
    need("collection", 3, "banner"),
  ];
  observations.catalog.items = [1, 2].map((id) => ({
    ...plant(id),
    plantType: "flower",
    image: { use: `item:${id}:image` },
  }));
  observations.catalog.collections = [
    { ...collection(3, "plant", [1, 2]), image: { use: "collection:3:image" } },
  ];
  const recipe = { parentItemIds: [1, 1], productItemId: 2 };
  const input = parseFlowerBreeding(
    Buffer.from(JSON.stringify({ recipes: [{ seriesId: 3, ...recipe }] })),
  );
  const before = assemble(observations, [original], input).dataset;
  observations.source = {
    ...observations.source,
    dataRevision: observations.source.dataRevision + 1,
  };
  const after = assemble(observations, [original], input).dataset;
  expect(after.source.dataRevision).not.toBe(before.source.dataRevision);
  expect(after.catalog.collections[0].flowerBreeding).toEqual([recipe]);
  expect(after.catalog).toEqual(before.catalog);
});

test("报价保留直接交付物和支付货币，店铺说明不引入物品", () => {
  const observations = clientReadRecordsFixture();
  const { catalog } = observations;
  catalog.items = [1, 2, 3, 4].map((id) => reference(id));
  catalog.shops.push({
    id: "neighborWardrobe",
    name: "友邻衣橱",
  });
  catalog.purchaseOffers.push({
    id: "neighborWardrobe:1",
    shopId: "neighborWardrobe",
    deliveredItemId: 1,
    currencyItemId: 2,
    price: { kind: "fixed", amount: 0 },
  });
  const build = () => assemble(observations, [], emptyFlowerBreeding());
  expect(build().dataset.catalog.items).toEqual(catalog.items.slice(0, 2));
  catalog.items = catalog.items.filter(({ id }) => id !== 2);
  expect(build).toThrow("Missing reference identity 2");
});

test("同一源对象跨用途共享原图，组装同时投影图片引用和具体来源", () => {
  const observations = clientReadRecordsFixture();
  observations.imageObjects = [object];
  observations.imageNeeds = [need("item", 1, "icon"), need("collection", 2, "banner")];
  observations.catalog.items = [
    {
      ...material(1),
      kind: "furniture",
      areaLoad: null,

      furnitureType: null,
      size: null,
      image: { use: "item:1:image" },
    },
  ];
  observations.catalog.collections = [
    { ...collection(2, "furniture", [1]), image: { use: "collection:2:image" } },
  ];
  const input = emptyFlowerBreeding();
  const result = assemble(observations, [original], input);
  expect(result.dataset.catalog.items[0]).toMatchObject({
    image: { assetId: object.key, variant: "icon" },
  });
  expect(result.dataset.catalog.collections[0]).toMatchObject({
    image: { assetId: object.key, variant: "banner" },
  });
  expect(result.imageJobs).toHaveLength(2);
  expect(result.fieldProvenance.fields).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        entity: { collection: "catalog.items", id: 1 },
        fieldPath: "image",
        status: "confirmed",
        sources: [
          { kind: "table", file: "source/prepared/ed.obb", table: 325, rowOffset: 2, fields: [5] },
          { kind: "asset", file: "fixture.blk", pathId: "1" },
        ],
      }),
    ]),
  );
  expect(JSON.stringify(assemble(observations, [original], input))).toBe(JSON.stringify(result));
});

test("物品与套组各自保留原序获取文案和来源，并拒绝冲突或未知引用", () => {
  const observations = clientReadRecordsFixture();
  observations.imageObjects = [object];
  observations.imageNeeds = [need("item", 1, "icon"), need("collection", 2, "banner")];
  observations.catalog.items = [
    {
      ...material(1),
      kind: "furniture",
      areaLoad: null,

      furnitureType: null,
      size: null,
      image: { use: "item:1:image" },
    },
  ];
  observations.catalog.collections = [
    {
      ...collection(2, "furniture", [1]),
      image: { use: "collection:2:image" },
    },
  ];
  const source = (table: number, row: number, rowOffset: number, fields: number[]) => ({
    file: "prepared/ed.obb" as const,
    table,
    row,
    rowOffset,
    fields,
  });
  const display = (id: number, rowOffset: number, sourceIds: number[]) => ({
    id,
    sourceIds,
    source: source(profile.roots.ui, id, rowOffset, [0, 2]),
  });
  const hint = (sourceId: number, label: string | null): AcquisitionHints["hintRows"][number] => ({
    sourceId,
    label,
    textKey: sourceId + 100,
    actionText: null,
    actionCode: null,
    systemJump: null,
    openStateCfgId: null,
    sources: [
      source(profile.roots.acquisitionHints, sourceId, sourceId + 500, [0, 1, 2, 3, 4, 5]),
      ...(label ? [source(profile.roots.textmap, sourceId + 100, sourceId + 900, [1])] : []),
    ],
  });
  const records = observations.diagnostics.investigation.acquisitionHints;
  records.displayRows = [
    display(1, 10, [102, 0, 101, 103, 108, 101]),
    display(1, 11, [102, 101, 103, 108]),
    display(2, 12, [111]),
  ];
  records.hintRows = [
    hint(101, "采集"),
    hint(102, "完成相关备忘事项"),
    hint(103, "采集"),
    hint(108, null),
    hint(111, "格连商店购买"),
  ];
  const build = () => assemble(observations, [original], emptyFlowerBreeding());
  const result = build();
  expect(result.dataset.catalog.items[0]).toMatchObject({
    acquisitionHints: [
      { sourceId: 102, label: "完成相关备忘事项" },
      { sourceId: 101, label: "采集" },
      { sourceId: 103, label: "采集" },
      { sourceId: 108, label: null },
    ],
  });
  expect(result.dataset.catalog.collections[0]?.acquisitionHints).toEqual([
    { sourceId: 111, label: "格连商店购买" },
  ]);
  expect(result.fieldProvenance.fields).toContainEqual(
    expect.objectContaining({
      entity: { collection: "catalog.items", id: 1 },
      fieldPath: "acquisitionHints",
      status: "unresolved",
      reasonCode: "localized_text_missing",
      sources: expect.arrayContaining([
        expect.objectContaining({ table: profile.roots.ui, rowOffset: 11 }),
        expect.objectContaining({ table: profile.roots.acquisitionHints, rowOffset: 601 }),
        expect.objectContaining({ table: profile.roots.textmap, rowOffset: 1001 }),
      ]),
    }),
  );
  records.displayRows[1] = display(1, 11, [102, 103, 101, 108]);
  expect(build).toThrow("Conflicting acquisition hints for 1 at 10, 11");
  records.displayRows[1] = display(1, 11, [999]);
  expect(build).toThrow("Unknown acquisition hint 999 for 1 at 11");
  records.displayRows = [display(1, 10, [0]), display(2, 12, [108])];
  records.hintRows.push(hint(108, "未知"));
  expect(build).toThrow("Duplicate acquisition hint 108");
  records.hintRows.pop();
  const missing = build();
  expect(missing.dataset.catalog.items[0]).toMatchObject({ acquisitionHints: null });
  expect(missing.dataset.catalog.collections[0]?.acquisitionHints).toEqual([
    { sourceId: 108, label: null },
  ]);
  expect(missing.fieldProvenance.fields).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        entity: { collection: "catalog.items", id: 1 },
        reasonCode: "only_zero_acquisition_hint",
      }),
      expect.objectContaining({
        entity: { collection: "catalog.collections", id: 2 },
        reasonCode: "localized_text_missing",
      }),
    ]),
  );
});

test("种子引用正式阶段，缺图原因归属阶段物品", () => {
  const observations = clientReadRecordsFixture();
  const seed = need("seed", 1, "icon");
  const stage = need("item", 3, "icon");
  stage.references = [];
  stage.candidates = [];
  observations.imageObjects = [object];
  observations.imageNeeds = [seed, stage];
  observations.catalog.items = [
    {
      ...material(1),
      kind: "seed",
      areaLoad: null,
      image: { use: seed.id },
      growth: {
        kind: "staged",
        stages: [{ stageItemId: 3, relatedPlantId: 2 }],
      },
    },
    { ...material(3), kind: "growthStage", areaLoad: null, image: { use: stage.id } },
  ];
  observations.catalog.items.push({
    ...material(2),
    kind: "plant",

    flowerColorTagIds: null,
    fruitItemId: null,
    image: { use: "plant:2:image" },
  });
  const plantNeed = need("item", 2, "icon");
  plantNeed.id = "plant:2:image";
  plantNeed.candidates = [];
  plantNeed.references = [];
  observations.imageNeeds.push(plantNeed);
  const result = assemble(observations, [original], emptyFlowerBreeding());
  expect(result.imageJobs).toHaveLength(1);
  expect(result.imageBindings).toEqual(
    expect.arrayContaining([
      { use: seed.id, object: object.key, reason: null },
      { use: stage.id, object: null, reason: stage.reason },
    ]),
  );
  expect(result.fieldProvenance.fields).toContainEqual(
    expect.objectContaining({
      entity: { collection: "catalog.items", id: 3 },
      fieldPath: "image",
      status: "unresolved",
      reasonCode: stage.reason,
    }),
  );
});

test("同图不同 owner 不得借用对方用途，防止图片正确但来源归属错误", () => {
  const observations = clientReadRecordsFixture();
  observations.imageObjects = [object];
  observations.imageNeeds = [need("item", 1, "icon"), need("item", 2, "icon")];
  observations.catalog.items = [{ ...material(1), image: { use: "item:2:image" } }];
  expect(() => assemble(observations, [original], emptyFlowerBreeding())).toThrow(
    "different owner",
  );
  observations.catalog.items = [
    { ...material(1), image: { use: "item:1:image" } },
    { ...material(2), image: { use: "item:2:image" } },
  ];
  const result = assemble(observations, [original], emptyFlowerBreeding());
  expect(result.imageJobs).toHaveLength(1);
  expect(
    result.fieldProvenance.fields
      .filter((proof) => proof.fieldPath === "image")
      .map((proof) => proof.entity.id),
  ).toEqual([1, 2]);
});
