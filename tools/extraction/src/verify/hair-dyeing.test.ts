import { test, expect } from "vite-plus/test";
import { datasetFixture, material, plant } from "../../../../packages/schema/tests/fixture.ts";
import { hairDyeingFixture } from "../extraction/fixtures/hair-dyeing.ts";
import { observeHairDyeing } from "../extraction/source/hair-dyeing/read.ts";
import { imageCollector } from "../extraction/source/images.ts";
import { verifyHairDyeing, verifyMissingDyeingGroups } from "./hair-dyeing.ts";

test("分别核对解锁与发型区域缺失色组，资源恢复后拒绝旧预期", ({ onTestFinished }) => {
  const { inputs, tables, cleanup } = hairDyeingFixture();
  onTestFinished(cleanup);
  const groups = inputs.groups.value.colorGroups;
  const original = groups.splice(0, 2);
  const expected = { unlocks: [262], regions: [244, 262] };
  expect(verifyMissingDyeingGroups(inputs, tables, expected).has(244)).toBe(false);
  expect(() => verifyMissingDyeingGroups(inputs, tables, { ...expected, regions: [] })).toThrow(
    "缺失色组",
  );
  groups.push(...original);
  expect(() => verifyMissingDyeingGroups(inputs, tables, expected)).toThrow("缺失色组");
});

test("同步改写区域数据、读取记录和依据仍无法通过冻结输入验收", ({ onTestFinished }) => {
  const { inputs, tables, hairstyleIds, flowerIds, cleanup } = hairDyeingFixture();
  onTestFinished(cleanup);
  const observation = observeHairDyeing(
    inputs,
    tables,
    [],
    imageCollector([], new Map()),
    hairstyleIds,
    flowerIds,
  );
  const dataset = datasetFixture();
  dataset.catalog.items = [
    { ...material(601), kind: "appearance", hairstyle: true as const },
    { ...plant(50199), plantType: "flower", rarity: 0 },
  ];
  dataset.hairDyeing = {
    ...observation.data,
    colorGroups: observation.data.colorGroups.map((group) => ({ ...group, icon: null })),
    colorBlocks: observation.data.colorBlocks.map((block) => ({ ...block, icon: null })),
  };
  expect(() =>
    verifyHairDyeing(
      dataset,
      tables,
      inputs,
      hairstyleIds,
      observation.diagnostics,
      observation.proofs,
    ),
  ).not.toThrow();

  const verify = (candidate: typeof dataset, proofs = observation.proofs) =>
    verifyHairDyeing(candidate, tables, inputs, hairstyleIds, observation.diagnostics, proofs);
  const tampered = structuredClone(dataset);
  tampered.catalog.items[1] = { ...plant(50199), plantType: "flower", rarity: 2 };
  expect(() => verify(tampered)).toThrow(/品质不符/);
  tampered.catalog.items = dataset.catalog.items;
  tampered.hairDyeing.flowerCosts[0]!.quantity = 29;
  expect(() => verify(tampered)).toThrow(/染发用量不符/);
  tampered.hairDyeing.flowerCosts.shift();
  expect(() => verify(tampered)).toThrow(/未覆盖/);
  expect(() =>
    verify(
      dataset,
      observation.proofs.filter((p) => p.entity.collection !== "hairDyeing.flowerCosts"),
    ),
  ).toThrow(/field provenance/);

  const changed = structuredClone(observation);
  const changedDataset = structuredClone(dataset);
  changed.data.hairstyleConfigs[0]!.regions[0]!.name = "挑染发色";
  changedDataset.hairDyeing.hairstyleConfigs[0]!.regions[0]!.name = "挑染发色";
  changed.diagnostics.hairstyles[0]!.regions[0]!.textHash = 2263953777;
  const nameProof = changed.proofs.find((proof) => proof.fieldPath === "regions.0.name")!;
  const unrelated = changed.proofs.find((proof) => proof.fieldPath === "regions.1.name")!;
  nameProof.sources = unrelated.sources;

  expect(() =>
    verifyHairDyeing(
      changedDataset,
      tables,
      inputs,
      hairstyleIds,
      changed.diagnostics,
      changed.proofs,
    ),
  ).toThrow(
    /Independent field provenance sources hairDyeing\.hairstyleConfigs:601\.regions\.0\.name/,
  );
  expect(() =>
    verifyHairDyeing(
      changedDataset,
      tables,
      inputs,
      hairstyleIds,
      observation.diagnostics,
      observation.proofs,
    ),
  ).toThrow(/Independent dyeable hairstyle scope and regions/);
});
