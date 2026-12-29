import { expect, onTestFinished, test } from "vite-plus/test";
import { createFixture } from "../neighbors/fixtures/tables.ts";
import { imageCollector } from "../images.ts";
import { readReferences } from "./references.ts";
import { readFertilizerUses, readUtilityItems } from "./utility-items.ts";
import { createGameplayTagIndex } from "@loomix/schema/gameplay-tags";
import { emptyHairDyeing } from "@loomix/schema/hair-dyeing";
import { fieldSource } from "../../evidence/table.ts";
import { bindImages } from "../../images/bind.ts";
import type { FieldProvenance } from "../../evidence/domain-schema.ts";
import { readHouseBlueprints } from "./house-blueprints.ts";
import type { NeighborImageSlot } from "../../neighbor-images/model.ts";
import { verifyCatalogReferences } from "../../../verify/catalog-references.ts";
import { datasetFixture } from "../../../../../../packages/schema/tests/fixture.ts";

const small = "UISprite/Coins/Small";
const large = "UISprite/Coins/Large";
const missing = "UISprite/Coins/Missing";

test("施肥准入同时核对类型标签和展示说明，并保留原表证据", () => {
  const fixture = createFixture({
    327: [
      [11, null, 81, null, null, null, "增产肥"],
      [12, null, 81, null, null, null, "增产肥"],
      [13, null, 81, null, null, null, "肥料袋"],
    ],
    334: [11, 13].map((id) => [id, ...Array<null>(26).fill(null), { text: "提高增产概率" }]),
  });
  onTestFinished(fixture.cleanup);
  const { tables } = fixture.input;
  const tags = [
    { id: 1, parentId: null, internalName: "肥料袋", displayName: "肥料", enumName: null },
    { id: 2, parentId: 1, internalName: "增产肥", displayName: null, enumName: null },
  ];
  const uses = readFertilizerUses({
    tables,
    main: tables.byId(327),
    gameplayTags: {
      tags,
      names: new Map(),
      index: createGameplayTagIndex(tags),
      sources: () => [{ kind: "asset", file: "tags", pathId: "1" }],
    },
  });
  expect([...uses.keys()]).toEqual([11]);
  expect(uses.get(11)).toMatchObject([
    { kind: "table", table: 327, fields: [0, 6] },
    { kind: "asset" },
    { kind: "table", table: 334, fields: [27] },
    { kind: "table", table: 1, fields: [1] },
  ]);
});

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
  const read = (ids: number[]) => readReferences({ tables, main: tables.byId(327) }, ids);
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
  expect(verify).toThrow(/field provenance status/);
  unresolved.status = "unresolved";
  const keySource = unresolved.sources.find(
    (source) => source.kind === "table" && source.rawUint === 4108365555,
  );
  expect(keySource?.kind).toBe("table");
  if (keySource?.kind === "table") keySource.rawUint = 12;
  expect(verify).toThrow(/field provenance sources/);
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
  { smallPath: small, largePath: large, matches: [large, small], chosen: large },
  { smallPath: missing, largePath: large, matches: [large], chosen: large },
  { smallPath: small, largePath: missing, matches: [small], chosen: small },
  { smallPath: small, largePath: small, matches: [small], chosen: small },
  { smallPath: missing, largePath: null, matches: [], chosen: null },
])(
  "支付货币比较全部配置原图，小图 $smallPath、大图 $largePath",
  ({ smallPath, largePath, matches, chosen }) => {
    const fixture = createFixture({
      696: [],
      698: [],
      327: [
        [1, { text: "碎钱" }, 99],
        [2, { text: "碎钱" }, 99],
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
        {
          Name: "Large",
          Source: "coins",
          PathID: "3",
          Type: "Sprite",
          Container: `${prefix}${large}.png`,
        },
      ],
      new Map([["coins", "a".repeat(64)]]),
    );
    const main = tables.byId(327);
    const currency = 2;
    const { items } = readUtilityItems(
      { tables, main },
      new Set(),
      { data: { ...emptyHairDyeing(), colorGroups: [], colorBlocks: [] }, proofs: [] },
      {
        shops: [{ id: "glennsGoods", name: "格连" }],
        purchaseOffers: [
          {
            id: "glennsGoods:1",
            shopId: "glennsGoods",
            deliveredItemId: 1,
            currencyItemId: currency,
            price: { kind: "fixed", amount: 3 },
          },
        ],
      },
      [
        {
          entity: { collection: "catalog.purchaseOffers", id: "glennsGoods:1" },
          fieldPath: "currencyItemId",
          status: "confirmed",
          ruleId: "test",
          sources: [fieldSource(main.get(currency)!, [0, 2])],
          reasonCode: null,
        },
      ],
      images,
      () => [],
    );
    expect(items).toMatchObject([
      { id: currency, kind: "utilityItem", image: { use: "item:2:image" } },
    ]);
    expect(images.needs).toHaveLength(1);
    const [need] = images.needs;
    const references = [...new Set([largePath, smallPath].filter(Boolean))];
    expect(need!.references).toEqual(references);
    expect(need!.candidates.map(({ reference, rank }) => ({ reference, rank }))).toEqual(
      matches.map((reference) => ({ reference, rank: references.indexOf(reference) })),
    );
    expect(images.objects.map(({ assetType, pathId }) => [assetType, pathId])).toEqual(
      matches.map((reference) => ["Sprite", reference === large ? "3" : "1"]),
    );
    const originals = images.objects.map(({ key, pathId }) => ({
      object: key,
      file: `${key}.png`,
      sha256: key,
      width: pathId === "3" ? 419 : 56,
      height: pathId === "3" ? 430 : 57,
    }));
    const chosenObject = need!.candidates.find(({ reference }) => reference === chosen)?.object;
    expect(bindImages(images.needs, originals).image(need!.id)).toEqual(
      chosenObject ? { assetId: chosenObject, variant: "icon" } : null,
    );
  },
);

test("道具按身份合并染发和报价证据，保留已准入物品并拒绝无效支付类型", () => {
  const fixture = createFixture({
    327: [
      [11, { text: "花签" }, 99],
      [12, { text: "泡泡" }, 8],
    ],
    334: [],
    696: [],
    698: [],
    114: [[21, 1, 0, "11_3", 2, "12_2"]],
  });
  onTestFinished(fixture.cleanup);
  const { tables } = fixture.input;
  const main = tables.byId(327);
  const group = tables.byId(114).get(21)!;
  const proof = (
    collection: string,
    id: string | number,
    fieldPath: string,
    source: FieldProvenance["sources"][number],
  ): FieldProvenance => ({
    entity: { collection, id },
    fieldPath,
    status: "confirmed",
    ruleId: "test",
    sources: [source],
    reasonCode: null,
  });
  const dyeSource = fieldSource(group, [0, 3, 5]);
  const hairDyeing = {
    data: {
      ...emptyHairDyeing(),
      colorBlocks: [],
      colorGroups: [
        {
          id: 21,
          name: "色系",
          colorBlockIds: [],
          displayColor: [0, 0, 0, 0] as [number, number, number, number],
          icon: null,
          unlock: {
            mode: "partial" as const,
            sort: 1,
            flowerMatchEnabled: false,
            unlockCost: { itemId: 11, quantity: 3 },
            dyeCost: { itemId: 12, quantity: 2 },
          },
        },
      ],
    },
    proofs: [proof("hairDyeing.colorGroups", 21, "unlock", dyeSource)],
  };
  const read = (currencyItemId: number, admitted: number[] = []) => {
    const images = imageCollector([], new Map());
    const result = readUtilityItems(
      { tables, main },
      new Set(admitted),
      hairDyeing,
      {
        shops: [{ id: "glennsGoods", name: "格连" }],
        purchaseOffers: [
          {
            id: "glennsGoods:1",
            shopId: "glennsGoods",
            deliveredItemId: 12,
            currencyItemId,
            price: { kind: "fixed", amount: 2 },
          },
        ],
      },
      [
        proof(
          "catalog.purchaseOffers",
          "glennsGoods:1",
          "currencyItemId",
          fieldSource(main.get(11)!, [0]),
        ),
      ],
      images,
      () => [],
    );
    return { ...result, needs: images.needs };
  };
  const { items, proofs, needs } = read(11);
  expect(items.map(({ id }) => id)).toEqual([11, 12]);
  expect(proofs.find(({ id, field }) => id === 11 && field === "kind")?.sources).toContainEqual(
    dyeSource,
  );
  expect(needs.map(({ required, candidates }) => ({ required, candidates }))).toEqual([
    { required: false, candidates: [] },
    { required: false, candidates: [] },
  ]);
  expect(read(11, [12]).items.map(({ id }) => id)).toEqual([11]);
  expect(() => read(12)).toThrow(/Invalid utility item identity 12/);
});
