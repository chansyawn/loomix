import { entrySummary } from "@/features/omnidex/data/entry";
import { isNotFound } from "@tanstack/react-router";
import { describe, expect, it } from "vite-plus/test";
import type { ClothingItem, ClothingOutfit } from "./model.ts";
import { clothingDetail } from "./detail";

const first: ClothingItem = {
  id: 1,
  name: "木椅",
  image: null,
  rarity: null,
  description: null,
  classificationTags: [],
  styles: null,
  colors: null,
  materialTags: null,
};
const second = {
  ...first,
  id: 2,
  name: "木制水壶",
  classificationTags: [{ value: "511", label: "工具" }],
  acquisitionHints: [{ sourceId: 888, label: "活动奖励" }],
};
const set: ClothingOutfit = {
  id: 3,
  name: "木制套装",
  image: null,
  rarity: null,
  description: null,
  outfitName: null,
  componentIds: [2, 1],
};
const data = {
  appearances: [
    {
      id: 5,
      name: "卷发",
      image: null,
      rarity: null,
      description: null,
      classificationTags: [{ value: "508", label: "发型" }],
      unlockCards: [],
    },
  ],
  items: [first],
  outfits: [set, { ...set, id: 4, componentIds: [1] }],
  neighborOutfit: [],
  toolSkins: [second],
};

describe("clothing details", () => {
  it("单品保留自身字段", () => {
    expect(clothingDetail(data, "items", 1)).toMatchObject({
      kind: "item",
      record: first,
    });
  });
  it("preserves member order and distinguishes unavailable from empty members", () => {
    expect(clothingDetail(data, "outfits", 3)).toHaveProperty(
      "items",
      [second, first].map(entrySummary),
    );
    expect(
      clothingDetail({ ...data, outfits: [{ ...set, componentIds: null }] }, "outfits", 3),
    ).toMatchObject({ items: null });
    expect(
      clothingDetail({ ...data, outfits: [{ ...set, componentIds: [] }] }, "outfits", 3),
    ).toMatchObject({ items: [] });
  });
  it("shows appearances independently from clothing items", () => {
    expect(clothingDetail(data, "appearances", 5)).toEqual({
      kind: "appearance",
      record: data.appearances[0],
    });
  });
  it("treats missing records and IDs of the wrong kind as not found", () => {
    for (const [view, id] of [
      ["items", 3],
      ["outfits", 1],
      ["items", 999],
      ["appearances", 1],
      ["outfits", 5],
    ] as const) {
      try {
        clothingDetail(data, view, id);
        throw new Error("Expected not found");
      } catch (error) {
        expect(isNotFound(error)).toBe(true);
      }
    }
  });
});
