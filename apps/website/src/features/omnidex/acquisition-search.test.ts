import { expect, test } from "vite-plus/test";
import { omnidexSearchSchema, compactOmnidexSearch } from "./browse/search";
import { compactFurnitureSearch, furnitureSearchSchema } from "@/features/furniture/search";
import { clothingSearchSchema, compactClothingSearch } from "@/features/clothing/search";
import { compactPlantsSearch, plantsSearchSchema } from "@/features/plants/search";

test("目录旧链接忽略获取来源参数并保留其它筛选", () => {
  const input = {
    items: { q: "星屿", rarities: ["2"], acquisition: ["162"], sources: ["旧来源"] },
  };
  const compactions = [
    compactOmnidexSearch(omnidexSearchSchema.parse(input)),
    compactFurnitureSearch(furnitureSearchSchema.parse(input)),
    compactClothingSearch(clothingSearchSchema.parse(input)),
    compactPlantsSearch(plantsSearchSchema.parse(input)),
  ];
  for (const compact of compactions) {
    expect(compact.items).toMatchObject({ q: "星屿", rarities: ["2"] });
    expect(compact.items).not.toHaveProperty("acquisition");
    expect(compact.items).not.toHaveProperty("sources");
  }
});

test("植物系列和种子的旧链接保留相应视图的筛选", () => {
  const state = plantsSearchSchema.parse({
    view: "seeds",
    series: { flowerColors: ["20024"], acquisition: ["杂交"] },
    seeds: { harvestCounts: ["3"], acquisition: ["商店"] },
  });
  const compact = compactPlantsSearch(state);
  expect(compact.view).toBe("seeds");
  expect(compact.series).toMatchObject({ flowerColors: ["20024"] });
  expect(compact.seeds).toMatchObject({ harvestCounts: ["3"] });
  expect(compact.series).not.toHaveProperty("acquisition");
  expect(compact.seeds).not.toHaveProperty("acquisition");
});
