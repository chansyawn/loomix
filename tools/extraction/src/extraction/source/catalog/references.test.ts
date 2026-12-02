import { expect, onTestFinished, test } from "vite-plus/test";
import { createFixture } from "../neighbors/fixtures/tables.ts";
import { imageCollector } from "../images.ts";
import { readReferences } from "./references.ts";
import { readHouseBlueprints } from "./house-blueprints.ts";
import type { NeighborImageSlot } from "../../neighbor-images/model.ts";
import { verifyCatalogReferences } from "../../../verify/catalog-references.ts";
import { datasetFixture } from "../../../../../../packages/schema/tests/fixture.ts";

const small = "UISprite/Coins/Small";
const large = "UISprite/Coins/Large";
const missing = "UISprite/Coins/Missing";

test("引用描述区分无配置、未解析的原键和已解析正文，逐行核验", () => {
  const display = (id: number, value: number | { text: string } | null) => [
    id,
    ...Array<null>(26).fill(null),
    value,
  ];
  const fixture = createFixture({
    327: [1, 2, 3, 4, 5, 6].map((id) => [id, { text: "引用物品" }]),
    334: [
      display(2, 0),
      display(3, 4108365555),
      display(3, 33),
      display(4, { text: "说明" }),
      display(5, null),
      display(6, null),
      display(6, 33),
    ],
    487: [],
  });
  onTestFinished(fixture.cleanup);
  const { tables } = fixture.input;
  const read = (ids: number[]) =>
    readReferences(
      { tables, main: tables.byId(327) },
      ids,
      new Set(),
      imageCollector([], new Map()),
    );
  const { items, proofs } = read([1, 2, 3, 4, 5]);
  const fields = proofs
    .filter((proof) => proof.field === "description")
    .map(({ id, field, ...proof }) => ({
      ...proof,
      entity: { collection: "catalog.items", id },
      fieldPath: field,
    }));
  expect(fields.map((proof) => proof.status)).toEqual([
    "absent",
    "absent",
    "unresolved",
    "confirmed",
    "absent",
  ]);
  const catalog = datasetFixture().catalog;
  catalog.items = items.map(({ id, kind, name, description }) => ({
    id,
    kind,
    name,
    description,
    image: null,
  }));
  const verify = () => verifyCatalogReferences(catalog, tables, fields);
  verify();
  expect(() => read([6])).toThrow(/Conflicting item details/);
  const unresolved = fields[2]!;
  unresolved.status = "absent";
  expect(verify).toThrow(/field evidence status/);
  unresolved.status = "unresolved";
  const keySource = unresolved.sources.find(
    (source) => source.kind === "table" && source.rawUint === 4108365555,
  );
  expect(keySource?.kind).toBe("table");
  if (keySource?.kind === "table") keySource.rawUint = 12;
  expect(verify).toThrow(/field evidence sources/);
});

test("房屋图纸按物品 ID 绑定已提取的大图，仅供引用的同名物品不取图", ({ onTestFinished }) => {
  const fixture = createFixture({
    327: [
      [11, { text: "小屋图纸" }, 31],
      [12, { text: "小屋图纸" }, 31],
    ],
    334: [],
    324: [21, 22].map((stage) => [stage, ...Array<null>(26).fill(null), 30]),
    390: [[30, 11, 1, 1]],
  });
  onTestFinished(fixture.cleanup);
  const { tables } = fixture.input;
  const large: NeighborImageSlot = {
    resourceName: "HouseLarge",
    object: "b".repeat(64),
    ownership: "table-relation",
    configuration: [
      { table: 334, field: 5, rowOffset: 20, reference: "UISprite/Load/Item/HouseLarge" },
    ],
  };
  const images = imageCollector([], new Map());
  const { items } = readHouseBlueprints(
    { tables, main: tables.byId(327) },
    [
      {
        neighborId: 1,
        name: "友邻",
        socialAvatar: large,
        interior: null,
        diary: [],
        blueprints: [21, 22].map((stageId) => ({ stageId, itemId: 11, small: large, large })),
      },
    ],
    images,
    () => [],
  );
  expect(items.map(({ id, image }) => ({ id, image }))).toEqual([
    { id: 11, image: { use: "item:11:image" } },
  ]);
  expect(images.needs).toMatchObject([
    {
      id: "item:11:image",
      required: true,
      variant: "illustration",
      candidates: [{ object: large.object, reference: large.configuration[0]!.reference, rank: 0 }],
      sources: [
        { table: 334, fields: [0, 5], rowOffset: 20 },
        { table: 334, fields: [0, 5], rowOffset: 20 },
      ],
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
      327: [
        [1, { text: "碎钱" }],
        [2, { text: "碎钱" }],
      ],
      334: [1, 2].map((id) => [id, null, null, null, smallPath, largePath]),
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
      { tables, main: tables.byId(327) },
      [1, 2],
      new Set([2]),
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
