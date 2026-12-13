import { expect, test } from "vite-plus/test";
import type { Pattern } from "./data";
import { constructionSearch, queryConstruction } from "./search";

const leaves: Pattern = {
  id: 1,
  name: "叶中四季",
  image: null,
  view: "decalGroups",
  unlockItemId: null,
  rarity: null,
  aliases: undefined,
  shops: [],
  price: null,
  decals: [{ id: 26, name: "随秋之叶印花", image: null }],
};
const entries: Pattern[] = [
  leaves,
  {
    ...leaves,
    id: 2,
    name: "落雪时",
    unlockItemId: 10,
    rarity: 2,
    shops: [{ id: "loomixMart", name: "络米电视购" }],
    decals: [{ id: 12, name: "雪花", image: null }],
  },
];

test("按单款名称定位印花组，按组名命中时不预选单款", () => {
  const search = (q: string) =>
    queryConstruction(entries, constructionSearch.parse({ q, view: "decalGroups" })).rows;
  expect(search("随秋")).toMatchObject([{ id: 1, match: { id: 26 } }]);
  expect(search("四季")[0]?.match).toBeUndefined();
  expect(search("石路")).toEqual([]);
});

test("忽略无效商店，可筛出没有报价的组", () => {
  const filter = (shops: string[]) =>
    queryConstruction(entries, constructionSearch.parse({ shops, view: "decalGroups" })).rows.map(
      ({ id }) => id,
    );
  expect(filter(["unknown"])).toEqual([1, 2]);
  expect(filter(["__missing"])).toEqual([1]);
  expect(filter(["loomixMart"])).toEqual([2]);
});
