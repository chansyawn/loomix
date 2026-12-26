import type { MiscellaneousItem } from "./model.ts";
import { describe, expect, it } from "vite-plus/test";
import type { MiscellaneousData } from "./data";
import { filterGroups, queryMiscellaneous } from "./query";
import { emptyQuery, missing } from "./search";

const first: MiscellaneousItem = {
  id: 1,
  name: "银杏木",
  image: null,
  description: "可以用于打造家具。",
  rarity: 1,
};
const second: MiscellaneousItem = {
  ...first,
  id: 2,
  name: "碎贝壳",
  description: "海岸边捡到的材料。",
  rarity: 0,
};
const third: MiscellaneousItem = {
  ...first,
  id: 3,
  name: "未知物品",
  description: null,
  rarity: null,
};
const data: MiscellaneousData = [first, second, third];

describe("miscellaneous queries", () => {
  it("按礼盒身份筛选，与稀有度取交集，材料列表忽略道具筛选", () => {
    const utilities: MiscellaneousData = [
      { ...first, utilityType: "giftBox", name: "访客的赠礼" },
      { ...second, utilityType: "giftBox", name: "家具礼盒" },
      { ...third, utilityType: "other", name: "礼盒兑换券" },
    ];
    const search = { ...emptyQuery(), utilityTypes: ["giftBox"] };
    expect(queryMiscellaneous(utilities, search).rows.map(({ id }) => id)).toEqual([1, 2]);
    expect(queryMiscellaneous(utilities, { ...search, rarities: ["0"] }).rows).toEqual([
      utilities[1],
    ]);
    expect(queryMiscellaneous(data, search).rows).toEqual(data);
  });

  it("只搜索杂物的名称，并与稀有度筛选取交集", () => {
    const result = queryMiscellaneous(data, { ...emptyQuery(), q: "yinxingmu", rarities: ["1"] });
    expect(result.rows.map((item) => item.id)).toEqual([1]);
    expect(
      queryMiscellaneous(data, { ...emptyQuery(), q: "贝壳" }).rows.map(({ id }) => id),
    ).toEqual([2]);
    for (const q of ["家具", "海岸", "hai an"]) {
      expect(queryMiscellaneous(data, { ...emptyQuery(), q }).rows).toEqual([]);
    }
    expect(
      queryMiscellaneous(data, { ...emptyQuery(), rarities: [missing] }).rows.map(
        (item) => item.id,
      ),
    ).toEqual([3]);
  });

  it("sorts without mutating source data and keeps missing rarity last", () => {
    expect(
      queryMiscellaneous(data, { ...emptyQuery(), sort: "rarity-desc" }).rows.map(
        (item) => item.id,
      ),
    ).toEqual([1, 2, 3]);
    expect(
      queryMiscellaneous(data, { ...emptyQuery(), sort: "name-asc" }).rows.map((item) => item.id),
    ).toEqual([2, 3, 1]);
    expect(data).toEqual([first, second, third]);
  });

  it("offers available rarity filters and missing rarity only when present", () => {
    expect(filterGroups(data)[0]?.options).toContainEqual({ value: missing, label: "未提供" });
    expect(filterGroups([first, second])[0]?.options).not.toContainEqual({
      value: missing,
      label: "未提供",
    });
  });
});
