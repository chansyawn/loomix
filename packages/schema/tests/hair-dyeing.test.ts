import { expect, test } from "vite-plus/test";
import { emptyHairDyeing } from "../src/hair-dyeing/index.ts";
import { assertDatasetLocale, parseDataset } from "../src/dataset/index.ts";
import { referencedImages } from "../src/dataset/images.ts";
import { datasetFixture, material, reference, plant } from "./fixture.ts";

test("校验染色跨文档引用并保留区域缺省、显式空和组外默认色", () => {
  const dataset = datasetFixture();
  dataset.catalog.items = [
    { ...material(60688), kind: "appearance", hairstyle: true as const },
    reference(200023),
  ];
  dataset.hairDyeing = {
    ...emptyHairDyeing(),
    hairstyleConfigs: [
      {
        itemId: 60688,
        regions: [
          { id: 1, name: "整体发色", colorGroupIds: [262], defaultColorBlockId: 267 },
          { id: 2, name: "挑染发色", colorGroupIds: null, defaultColorBlockId: null },
          { id: 3, name: "挑染发色", colorGroupIds: [], defaultColorBlockId: null },
        ],
      },
    ],
    colorGroups: [
      {
        id: 262,
        name: "橙色系",
        colorBlockIds: [224],
        displayColor: [231, 124, 53, 255],
        icon: null,
        unlock: {
          mode: "full",
          sort: 3,
          flowerMatchEnabled: true,
          unlockCost: { itemId: 200023, quantity: 240 },
          dyeCost: null,
        },
      },
    ],
    colorBlocks: [
      { id: 224, displayColor: [231, 124, 53, 255], visualKind: "tint", icon: null },
      {
        id: 267,
        displayColor: [206, 199, 186, 255],
        visualKind: "tint",
        icon: { assetId: "default-hair-color", variant: "icon" },
      },
    ],
  };
  expect(parseDataset(dataset).hairDyeing).toEqual(dataset.hairDyeing);
  const promoted = parseDataset(dataset);
  promoted.catalog.items[1] = { ...material(200023), kind: "utilityItem" };
  expect(parseDataset(promoted).catalog.items[1]?.kind).toBe("utilityItem");
  promoted.hairDyeing.colorGroups[0]!.unlock.unlockCost = null;
  expect(() => parseDataset(promoted)).toThrow(/Utility item 200023 has no supported use/);
  expect(referencedImages(dataset)).toEqual([{ assetId: "default-hair-color", variant: "icon" }]);
  const unlockedGroup = dataset.hairDyeing.colorGroups[0]!;
  expect(() =>
    parseDataset({
      ...dataset,
      hairDyeing: { ...dataset.hairDyeing, colorGroups: [{ ...unlockedGroup, unlock: null }] },
    }),
  ).toThrow(/unlock/);
  const missingReferences = parseDataset(dataset);
  missingReferences.hairDyeing.colorBlocks.pop();
  missingReferences.catalog.items.pop();
  expect(() => parseDataset(missingReferences)).toThrow(
    /Unknown color block 267[\s\S]*Unknown dye material 200023/,
  );
});

test("染发花材按自身品质查用量，未知品质不按普通花计算，翻译不能改写配置", () => {
  const dataset = datasetFixture();
  const flower = { ...plant(1), plantType: "flower" as const, rarity: 2 };
  dataset.catalog.items = [flower, { ...flower, id: 2, rarity: null }];
  dataset.hairDyeing.flowerInputs = [
    { itemId: 1, colorTags: ["红色"] },
    { itemId: 2, colorTags: ["白色"] },
  ];
  dataset.hairDyeing.flowerCosts = [{ rarity: 0, quantity: 30 }];
  expect(() => parseDataset(dataset)).toThrow(/Missing flower cost/);
  dataset.hairDyeing.flowerCosts.push({ rarity: 2, quantity: 4 });
  const translated = parseDataset(dataset);
  translated.context.locale = "ja";
  assertDatasetLocale(translated, "ja", dataset);
  translated.hairDyeing.flowerInputs[0]!.colorTags = ["赤"];
  expect(() => assertDatasetLocale(translated, "ja", dataset)).toThrow(/染发配色.*flowerInputs/);
  translated.hairDyeing.flowerInputs[0]!.colorTags = ["红色"];
  translated.hairDyeing.flowerCosts[1]!.quantity = 2;
  expect(() => assertDatasetLocale(translated, "ja", dataset)).toThrow(/染发用量/);
  for (const cost of [
    { rarity: 2, quantity: 3 },
    { rarity: 3, quantity: 0 },
    { rarity: 5, quantity: 1 },
  ]) {
    dataset.hairDyeing.flowerCosts.push(cost);
    expect(() => parseDataset(dataset)).toThrow();
    dataset.hairDyeing.flowerCosts.pop();
  }
});
