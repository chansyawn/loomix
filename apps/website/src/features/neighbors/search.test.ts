import { expect, test } from "vite-plus/test";
import { neighborFixture } from "./fixture";
import { queryNeighbors } from "./query";
import { projectNeighborList, toNeighborsView } from "./view";
import { neighborsSearchSchema } from "./search";

function view() {
  const { database, mapping, catalog, gameplayTags } = neighborFixture();
  return projectNeighborList(toNeighborsView(database, mapping, catalog, gameplayTags));
}

test("匹配友邻名称、昵称、英文名和拼音", () => {
  const data = view();
  for (const q of ["绵朵莉", "mianduoli", "mdl", "咪朵", "miduo", "Mianduo"]) {
    expect(queryNeighbors(data, { q, galaxy: "" }).rows.map((neighbor) => neighbor.id)).toEqual([
      2,
    ]);
  }
  expect(queryNeighbors(data, { q: "manna", galaxy: "" }).rows.map((row) => row.id)).toEqual([1]);
  for (const q of ["云果的星球", "幻雪"]) {
    expect(queryNeighbors(data, { q, galaxy: "" }).rows).toEqual([]);
  }
});

test("keeps galaxy filtering and ignores blank queries", () => {
  const data = view();
  expect(queryNeighbors(data, { q: " ", galaxy: "" }).rows).toHaveLength(4);
  const { rows, counts } = queryNeighbors(data, { q: "", galaxy: "1" });
  expect(counts.get("")).toBe(4);
  expect(counts.get("1")).toBe(2);
  expect(rows.map((neighbor) => neighbor.id)).toEqual([1, 2]);
  expect(queryNeighbors(data, { q: "mianduoli", galaxy: "4" }).rows).toEqual([]);
});

test("星系按编号选择，切换语言保留命中，忽略无效编号和旧译名", () => {
  const data = view();
  const translated = {
    ...data,
    galaxies: data.galaxies.map((choice) => ({ ...choice, label: "Galaxy" })),
    neighbors: data.neighbors.map((neighbor) => ({
      ...neighbor,
      stars: neighbor.stars.map((star) => ({ ...star, galaxy: "Galaxy" })),
    })),
  };
  for (const galaxy of [1, "1"]) {
    const search = neighborsSearchSchema.parse({ galaxy });
    expect(queryNeighbors(translated, search).rows.map(({ id }) => id)).toEqual([1, 2]);
  }
  for (const galaxy of [0, 1.5, 999, "禾夏", "Galaxy"])
    expect(queryNeighbors(translated, neighborsSearchSchema.parse({ galaxy })).rows).toHaveLength(
      4,
    );
});
