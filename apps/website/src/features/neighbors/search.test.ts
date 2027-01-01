import { createWebsiteTagIndex } from "@/features/omnidex/data/website-tags";
import { expect, test } from "vite-plus/test";
import { neighborFixture } from "./fixture";
import { queryNeighbors } from "./query";
import { projectNeighborList, toNeighborsView } from "./view";
import { neighborsSearchSchema } from "./search";

function view() {
  const { database, mapping, catalog, gameplayTags } = neighborFixture();
  return projectNeighborList(
    toNeighborsView(database, mapping, catalog, createWebsiteTagIndex(gameplayTags.tags)),
  );
}

test("匹配友邻名称、昵称、英文名和拼音", () => {
  const data = view();
  for (const q of ["绵朵莉", "mianduoli", "mdl", "咪朵", "miduo", "Mianduo"]) {
    expect(queryNeighbors(data, { q, galaxy: null }).rows.map((neighbor) => neighbor.id)).toEqual([
      2,
    ]);
  }
  expect(queryNeighbors(data, { q: "manna", galaxy: null }).rows.map((row) => row.id)).toEqual([1]);
  for (const q of ["云果的星球", "幻雪"]) {
    expect(queryNeighbors(data, { q, galaxy: null }).rows).toEqual([]);
  }
});

test("奇季与星系取交集，候选计数只受其他筛选条件影响", () => {
  const data = view();
  const season = { id: 1, name: "沐雪季", image: null };
  data.neighbors[1]!.themeSeasons = [season];
  data.neighbors[2]!.themeSeasons = [season];
  const selected = neighborsSearchSchema.parse({ galaxy: 1, themeSeasons: ["1", "1", "499"] });
  const { rows, groups, counts, themeSeasons } = queryNeighbors(data, selected);
  expect(rows.map((row) => row.id)).toEqual([2]);
  expect(themeSeasons).toEqual(["1"]);
  expect(counts.get("")).toBe(2);
  expect(counts.get("4")).toBe(1);
  expect(groups[0]?.options[0]).toMatchObject({ count: 1, disabled: false });
  const empty = queryNeighbors(data, { ...selected, q: "蛮蛮" });
  expect(empty.rows).toEqual([]);
  expect(empty.themeSeasons).toEqual(["1"]);
  expect(empty.groups[0]?.options[0]).toMatchObject({ count: 0, disabled: true });
});

test("按星系筛选并忽略空白搜索词", () => {
  const data = view();
  expect(queryNeighbors(data, { q: " ", galaxy: null }).rows).toHaveLength(4);
  const { rows, counts, galaxy } = queryNeighbors(data, { q: "", galaxy: 1 });
  expect(galaxy?.label).toBe("禾夏");
  expect(counts.get("")).toBe(4);
  expect(counts.get("1")).toBe(2);
  expect(rows.map((neighbor) => neighbor.id)).toEqual([1, 2]);
  expect(queryNeighbors(data, { q: "mianduoli", galaxy: 4 }).rows).toEqual([]);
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
  const search = neighborsSearchSchema.parse({ galaxy: 1 });
  expect(queryNeighbors(translated, search).rows.map(({ id }) => id)).toEqual([1, 2]);
  for (const galaxy of [0, 1.5, 999, "1", "禾夏", "Galaxy"])
    expect(queryNeighbors(translated, neighborsSearchSchema.parse({ galaxy })).rows).toHaveLength(
      4,
    );
});
