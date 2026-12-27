import { expect, test } from "vite-plus/test";
import { parseDataset, validateDataset } from "../src/dataset/index.ts";
import { buildSearchIndex } from "../src/website-resources/search-index.ts";
import { datasetFixture, material } from "./fixture.ts";

function constructionFixture() {
  const dataset = datasetFixture();
  dataset.catalog.items.push({ ...material(10), kind: "roadUnlock" });
  dataset.construction = {
    areaLoad: null,
    roads: [{ id: 1, name: "石路", image: null, unlockItemId: 10 }],
    decalGroups: [{ id: 1, name: "叶中四季", image: null, unlockItemId: null }],
    decals: [{ id: 1, name: "随秋之叶印花", image: null, groupId: 1 }],
  };
  return dataset;
}

test("路面、印花组与单款可共用编号，有解锁物品时只索引一次", () => {
  const rows = buildSearchIndex(parseDataset(constructionFixture()));
  expect(rows).toHaveLength(3);
  expect(rows).toContainEqual(expect.objectContaining({ kind: "item", id: 10, aliases: ["石路"] }));
  expect(rows).toContainEqual(expect.objectContaining({ kind: "decalGroup", id: 1 }));
  expect(rows).toContainEqual(
    expect.objectContaining({ kind: "decal", groupId: 1, unlockItemId: null }),
  );
});

test("拒绝重复或跨类型解锁、无所属组的印花与空组", () => {
  const dataset = constructionFixture();
  const { roads, decalGroups, decals } = dataset.construction;
  roads.push({ ...roads[0]!, id: 2 });
  decalGroups[0]!.unlockItemId = 10;
  decals[0]!.groupId = 2;
  expect(validateDataset(dataset).map(({ message }) => message)).toEqual(
    expect.arrayContaining([
      "Invalid roadUnlock 10",
      "Invalid decalGroupUnlock 10",
      "Unknown decal group 2",
      "Empty decal group 1",
    ]),
  );
});
