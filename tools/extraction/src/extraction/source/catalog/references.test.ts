import { expect, onTestFinished, test } from "vite-plus/test";
import { createFixture } from "../neighbors/fixtures/tables.ts";
import { imageCollector } from "../images.ts";
import { readReferences } from "./references.ts";
import type { NeighborImageSlot } from "../../neighbor-images/model.ts";

const small = "UISprite/Coins/Small";
const large = "UISprite/Coins/Large";
const missing = "UISprite/Coins/Missing";

test("房屋图纸按物品 ID 绑定已提取的大图，仅供引用的同名物品不取图", ({ onTestFinished }) => {
  const fixture = createFixture({
    318: [
      [11, { text: "小屋图纸" }],
      [12, { text: "小屋图纸" }],
    ],
    325: [],
  });
  onTestFinished(fixture.cleanup);
  const { tables } = fixture.input;
  const large: NeighborImageSlot = {
    resourceName: "HouseLarge",
    object: "b".repeat(64),
    ownership: "table-relation",
    configuration: [
      { table: 325, field: 5, rowOffset: 20, reference: "UISprite/Load/Item/HouseLarge" },
    ],
  };
  const images = imageCollector([], new Map());
  const { items } = readReferences(
    { tables, main: tables.byId(318) },
    [11, 12],
    { currencyIds: new Set(), blueprintImages: new Map([[11, large]]) },
    images,
  );
  expect(items.map(({ image }) => image)).toEqual([{ use: "item:11:image" }, null]);
  expect(images.needs).toMatchObject([
    {
      id: "item:11:image",
      required: true,
      variant: "illustration",
      candidates: [{ object: large.object, reference: large.configuration[0]!.reference, rank: 0 }],
      sources: [{ table: 325, fields: [0, 5], rowOffset: 20 }],
    },
  ]);
});

test.each([
  { smallPath: small, largePath: large, expected: small, rank: 0 },
  { smallPath: missing, largePath: large, expected: large, rank: 1 },
  { smallPath: small, largePath: small, expected: small, rank: 0 },
  { smallPath: missing, largePath: null, expected: null, rank: null },
])(
  "支付货币按物品身份取图，小图 $smallPath、大图 $largePath",
  ({ smallPath, largePath, expected, rank }) => {
    const fixture = createFixture({
      318: [
        [1, { text: "碎钱" }],
        [2, { text: "碎钱" }],
      ],
      325: [1, 2].map((id) => [id, null, null, null, smallPath, largePath]),
    });
    onTestFinished(fixture.cleanup);
    const { tables } = fixture.input;
    const prefix = "assets/moleres/rel/sres/";
    const images = imageCollector(
      [
        {
          Name: "Small",
          Source: "coins",
          PathID: "1",
          Type: "Sprite",
          Container: `${prefix}UISprite/Coins/Atlas.png`,
        },
        {
          Name: "Large",
          Source: "coins",
          PathID: "2",
          Type: "Texture2D",
          Container: `${prefix}${large}.png`,
        },
      ],
      new Map([["coins", "a".repeat(64)]]),
    );
    const { items } = readReferences(
      { tables, main: tables.byId(318) },
      [1, 2],
      { currencyIds: new Set([2]), blueprintImages: new Map() },
      images,
    );
    expect(items.map((item) => item.image)).toEqual([null, { use: "item:2:image" }]);
    expect(images.needs).toHaveLength(1);
    expect(images.needs[0]!.references).toEqual([
      ...new Set([smallPath, largePath].filter(Boolean)),
    ]);
    expect(images.needs[0]!.candidates.map(({ reference, rank }) => ({ reference, rank }))).toEqual(
      expected ? [{ reference: expected, rank }] : [],
    );
  },
);
