import { expect, test } from "vite-plus/test";
import { createFixture } from "../source/neighbors/fixtures/tables.ts";
import { readPoolIndex } from "../source/random-pools/read.ts";
import { readResourcePoolReferences } from "../source/starsea/resources.ts";
import { assembleStarseaSpawns } from "./starsea-spawns.ts";

test("星海三档按物品合并，末档共用一份候选，附加条件和未知规则须逐行复核", ({ onTestFinished }) => {
  const entry = (pool: number, item: number, weight: number, tracker: number | null = null) => [
    pool,
    2,
    item,
    null,
    1,
    weight,
    null,
    null,
    null,
    null,
    null,
    tracker,
    null,
    null,
    1,
  ];
  const fixture = createFixture({
    575: [
      entry(7100010, 11, 2),
      entry(7100010, 12, 8, 6202),
      entry(7100011, 12, 7, 6202),
      entry(7100011, 11, 3),
      entry(7100012, 11, 4),
      entry(7100012, 12, 6, 6202),
      entry(80134, 39000, 1),
      entry(80135, 39005, 1),
    ],
    668: [null, 1, 2, 3].map((tier, index) => [
      index + 1,
      100,
      tier,
      `矿石:80134,1品矿石:80135,河鱼:710001${Math.min(index, 2)}`,
    ]),
  });
  onTestFinished(fixture.cleanup);
  const { tables } = fixture.input;
  const references = readResourcePoolReferences(tables);
  const pools = readPoolIndex(tables);
  const tracker = {
    id: 6202,
    condition: { thresh: 1, habitatRestored: { habitatId: 2001 } },
    source: {
      kind: "assetJson" as const,
      file: "tracker.json",
      source: "config.blk",
      pathId: "1",
      pointer: "/6202/conditionjson",
      sha256: "a".repeat(64),
    },
  };
  const project = () =>
    assembleStarseaSpawns(
      { pools: [...pools.values()], references, trackers: [tracker] },
      { items: [], collections: [] },
      { tags: [{ id: 37, internalName: "河鱼", displayName: "河鱼", parentId: null }] },
    );
  const { creatures, minerals } = project();
  expect(creatures.get(1)).toEqual([
    {
      tagId: 37,
      variant: "regular",
      candidates: [
        { itemId: 11, weights: [2, 3, 4], vignetteId: null },
        { itemId: 12, weights: [8, 7, 6], vignetteId: 2001 },
      ],
    },
  ]);
  expect(minerals).toEqual([
    { id: "standard", candidates: [{ itemId: 39000, weight: 1 }] },
    { id: "rare", candidates: [{ itemId: 39005, weight: 1 }] },
  ]);
  const fish = pools.get(7100011)!.entries[0];
  fish.trackerId = null;
  expect(project).toThrow("条件不一致");
  fish.trackerId = tracker.id;
  fish.field14 = 2;
  expect(project).toThrow("候选 12 需复核");
  fish.field14 = 1;
  tracker.condition.thresh = 2;
  expect(project).toThrow();
  tracker.condition.thresh = 1;
  const last = references.at(-1)!;
  last.poolId = 7100010;
  expect(project).toThrow("档位冲突");
  references.splice(6);
  expect(project).toThrow("缺少档位");
});
