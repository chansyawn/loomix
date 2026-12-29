import { expect, test } from "vite-plus/test";
import type { Catalog, Item } from "@loomix/schema/catalog";
import { parseCatalog } from "@loomix/schema/catalog";
import { verifySellPrices } from "../../../../verify/sell-prices.ts";
import { profile } from "../../../../profile.ts";
import type { TableRow } from "../../../types.ts";
import { Tables } from "../../decode/tables.ts";
import { readSellPrices } from "./read.ts";

function fixture() {
  const base = {
    description: null,
    image: null,
    rarity: null,
    tagIds: [],
    acquisitionHints: null,
  };
  const items: Item[] = [
    { ...base, id: 101, name: "舞台", kind: "material" },
    { ...base, id: 102, name: "短袜", kind: "clothing" },
    { ...base, id: 103, name: "提灯", kind: "clothing" },
    {
      ...base,
      id: 104,
      name: "鱼",
      kind: "creature",

      scientificName: null,
      region: null,
      habitat: null,
      activeSeasons: null,
      activeTimes: null,
      activeWeather: null,
      size: null,
    },
    {
      ...base,
      id: 105,
      name: "鱼汤",
      kind: "dish",
      areaLoad: null,
      strength: null,
      effects: null,
      cookingRecipe: {
        slots: [{ kind: "item", position: 1, itemId: 104 }],
        cookwareId: null,
        difficultyId: null,
        difficulty: null,
        cookware: null,
        tastes: null,
        unlockCondition: null,
        chanceSource: null,
      },
    },
    { id: 106, name: "同名测试鱼", kind: "reference", description: null, image: null },
    { id: 200002, name: "碎钱", kind: "reference", description: null, image: null },
    { id: 200014, name: "友邻服饰币", kind: "reference", description: null, image: null },
  ];
  type Cells = Record<number, number>;
  type Row = TableRow & { cells: Cells };
  const rows: Row[] = [];
  const add = (root: number, cells: Cells) =>
    rows.push({ root, rowOffset: rows.length + 1, cells });
  const { ui, clothing, recipes, items: main } = profile.roots;
  add(ui, { 0: 101, 14: 52 });
  add(ui, { 0: 101, 14: 52 });
  add(ui, { 0: 102, 14: 42, 37: 105 });
  add(ui, { 0: 103, 37: 205 });
  add(ui, { 0: 104, 14: 15 });
  add(ui, { 0: 105, 14: 10 });
  add(ui, { 0: 106, 14: 1 });
  add(main, { 0: 102, 2: 20 });
  add(main, { 0: 103, 2: 20 });
  add(main, { 0: 104, 2: 7 });
  add(main, { 0: 200002 });
  add(main, { 0: 200014 });
  add(674, { 0: 1 });
  add(674, { 0: 8 });
  add(clothing, { 0: 102 });
  add(clothing, { 0: 103 });
  add(recipes, { 0: 8000, 4: 105 });
  add(651, { 0: 7, 2: Math.fround(1), 3: Math.fround(1.1), 4: Math.fround(1.3) });
  add(651, { 0: 7, 1: 1, 2: Math.fround(1), 3: Math.fround(1.1), 4: Math.fround(1.3) });
  add(126, { 0: 2, 6: 1000 });
  add(126, { 0: 1 });
  const numeric = (row: Row | undefined, field: number, fallback: number | null = null) =>
    row?.cells[field] ?? fallback;
  const tables = Object.assign(Object.create(Tables.prototype) as Tables, {
    rows: (root: number) => rows.filter((row) => row.root === root),
    uint: numeric,
    float: numeric,
    textmap: {
      387386527: { nameZh: "碎钱", rowOffset: 94 },
      88034602: { nameZh: "友邻服饰币", rowOffset: 95 },
      3495468426: { nameZh: "售卖价格", rowOffset: 96 },
    },
  });
  const catalog = {
    items,
    shops: [
      { id: "glennsGoods", name: "格连商店" },
      { id: "neighborWardrobe", name: "友邻衣橱" },
    ],
    purchaseOffers: [],
    collections: [],
    inspoBoxes: [],
    rewardDisplays: [],
    categoryRewards: [],
    hangoutGames: [],
    gathering: [],
    sellPrices: [],
    cookingMastery: [],
  } satisfies Catalog;
  return { catalog, tables, add };
}

test("按物品与渠道提取出售价格，菜肴仅记录计价方式", () => {
  const { catalog, tables } = fixture();
  const { prices, proofs, diagnostics, cookingMastery } = readSellPrices(tables, catalog.items);
  expect(prices.map(({ id, price }) => [id, price])).toEqual([
    ["glennsGoods:101", { kind: "base", amount: 52 }],
    ["glennsGoods:102", { kind: "base", amount: 42 }],
    ["neighborWardrobe:102", { kind: "base", amount: 105 }],
    ["neighborWardrobe:103", { kind: "base", amount: 205 }],
    ["glennsGoods:104", { kind: "creatureStars", amounts: [15, 17, 20] }],
    ["glennsGoods:105", { kind: "ingredients" }],
  ]);
  expect(diagnostics.amountRows.find(({ itemId }) => itemId === 106)?.listed).toBe(false);
  expect(cookingMastery).toEqual([
    { id: 1, saleBonusBasisPoints: null },
    { id: 2, saleBonusBasisPoints: 1000 },
  ]);
  const parsed = parseCatalog({ ...catalog, sellPrices: prices, cookingMastery });
  expect(() => parseCatalog({ ...parsed, cookingMastery: [] })).toThrow(
    "requires cooking mastery levels",
  );
  expect(() => parseCatalog({ ...parsed, cookingMastery: cookingMastery.slice(1) })).toThrow(
    "consecutive",
  );
  expect(() =>
    parseCatalog({
      ...parsed,
      cookingMastery: [
        { id: 1, saleBonusBasisPoints: null },
        { id: 2, saleBonusBasisPoints: null },
      ],
    }),
  ).toThrow("Missing cooking mastery bonus");
  expect(() =>
    verifySellPrices({ ...parsed, cookingMastery: cookingMastery.slice(0, 1) }, proofs, tables),
  ).toThrow("Published cooking mastery");
  verifySellPrices(parsed, proofs, tables);
  const first = prices[0]!;
  expect(() => parseCatalog({ ...parsed, sellPrices: [first, first] })).toThrow();
  expect(() =>
    parseCatalog({ ...parsed, sellPrices: [{ ...first, currencyItemId: 200014 }] }),
  ).toThrow();
  expect(() =>
    verifySellPrices({ ...parsed, sellPrices: prices.slice(1) }, proofs, tables),
  ).toThrow("Published sell prices match frozen sources");
});

test("金额重复配置冲突时中止提取", () => {
  const { catalog, tables, add } = fixture();
  add(334, { 0: 101, 14: 99 });
  expect(() => readSellPrices(tables, catalog.items)).toThrow("Conflicting sell amounts");
});
