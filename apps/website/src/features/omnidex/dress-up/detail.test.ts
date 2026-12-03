import { loadCategoryDetail } from "@/features/omnidex/data/fixture";
import { describe, expect, it, vi, afterEach } from "vite-plus/test";
import { catalogFixture, fixtureRequest } from "../data/fixture.ts";
import type {
  DressUpItem,
  DressUpOutfit,
} from "@loomix/schema/website-views/omnidex/dress-up/model";
import { dressUpDetail } from "@loomix/schema/website-views/omnidex/dress-up/detail";

const first: DressUpItem = {
  id: 1,
  name: "木椅",
  image: null,
  quality: null,
  description: null,
  category: null,
  styles: null,
  colors: null,
  materials: null,
};
const second = {
  ...first,
  id: 2,
  name: "木制水壶",
  category: "工具",
  acquisitionHints: ["活动奖励"],
};
const set: DressUpOutfit = {
  id: 3,
  name: "木制套装",
  image: null,
  quality: null,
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
      quality: null,
      description: null,
      category: "发型",
      unlockCards: [],
    },
  ],
  items: [first],
  outfits: [set, { ...set, id: 4, componentIds: [1] }],
  neighborOutfit: [],
  toolSkins: [second],
};

afterEach(() => vi.unstubAllGlobals());

describe("dressUp details", () => {
  it("单品保留自身字段", () => {
    expect(dressUpDetail(data, "items", 1)).toMatchObject({
      kind: "item",
      record: first,
    });
  });
  it("preserves member order and distinguishes unavailable from empty members", () => {
    expect(dressUpDetail(data, "outfits", 3)).toMatchObject({ items: [second, first] });
    expect(
      dressUpDetail({ ...data, outfits: [{ ...set, componentIds: null }] }, "outfits", 3),
    ).toMatchObject({ items: null });
    expect(
      dressUpDetail({ ...data, outfits: [{ ...set, componentIds: [] }] }, "outfits", 3),
    ).toMatchObject({ items: [] });
  });
  it("shows appearances independently from dressUp items", () => {
    expect(dressUpDetail(data, "appearances", 5)).toEqual({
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
        dressUpDetail(data, view, id);
        throw new Error("Expected not found");
      } catch (error) {
        expect(error).toBeInstanceOf(Error);
      }
    }
  });
  it("loads real schema data and keeps network or validation failures retryable", async () => {
    vi.stubGlobal("fetch", vi.fn(fixtureRequest(catalogFixture({ dressUp: data }))));
    expect(await loadCategoryDetail("dressUp", "1")).toMatchObject({ record: first });
    expect(await loadCategoryDetail("dressUp", "2")).toMatchObject({ record: second });
    expect(await loadCategoryDetail("dressUp", "3")).toMatchObject({ items: [second, first] });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 503 })));
    await expect(loadCategoryDetail("dressUp", "1")).rejects.toThrow("503");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}")));
    await expect(loadCategoryDetail("dressUp", "1")).rejects.toThrow();
  });
});
