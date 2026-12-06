import { isNotFound } from "@tanstack/react-router";
import { describe, expect, it, vi, afterEach } from "vite-plus/test";
import { catalogFixture, fixtureRequest, imageIndexFixture } from "../data/fixture.ts";
import type { CreatureItem, CreatureSeries } from "./model.ts";
import { catalogDetailFixture } from "../data/fixture";
import { entryOverview } from "../entry-detail/entry-overview";
import { isletRelationFields } from "../entry-detail/item-relation-presentation";
import { overviewFieldGroups } from "../entry-detail/overview-fields";
import { creaturesDetail, loadCreaturesDetail, parseCreaturesId } from "./detail";
import { creaturesDetailPresentation } from "./detail-presentation";

const first: CreatureItem = {
  id: 1,
  name: "草鱼",
  image: null,
  quality: null,
  description: null,
  category: null,
  scientificName: null,
  habitValues: { activeTimes: [], activeWeather: [] },
  region: null,
  habitat: null,
  activeSeasons: null,
  activeTimes: null,
  activeWeather: null,
  sizeRange: null,
};
const second: CreatureItem = { ...first, id: 2, name: "青鱼" };

const group: CreatureSeries = {
  id: 3,
  name: "河川鱼类",
  image: null,
  quality: null,
  description: null,
  seriesName: null,
  creatureIds: [2, 1],
};
const data = { items: [first, second], series: [group, { ...group, id: 4, creatureIds: [1] }] };

afterEach(() => vi.unstubAllGlobals());

describe("creatures details", () => {
  it("获取与出没按地点和时间展示，特产来源与出没星屿各自链接到对应栏目", () => {
    const fish = {
      ...first,
      region: ["全地区"],
      habitat: ["河流、湖泊"],
      activeSeasons: ["春、夏"],
      activeTimes: ["白天"],
      habitValues: { activeTimes: [{ label: "白天", icon: null }], activeWeather: [] },
    };
    const creatures = { items: [fish], series: [] };
    const { catalog, gameplayTags } = catalogFixture({ creatures });
    const index = catalogDetailFixture(catalog, imageIndexFixture(catalog), gameplayTags);
    const overview = entryOverview(index, index.index.byId.get(fish.id)!);
    const detail = creaturesDetailPresentation(creaturesDetail(creatures, "items", fish.id));
    const preferences = {
      title: "友邻喜好",
      fields: [{ kind: "text" as const, label: "好感", value: "蛮蛮" }],
    };
    const islet = {
      id: 28,
      name: "灰矿之屿",
      image: null,
      regions: [{ name: "禾夏H83区", exploration: true, encounter: false }],
    };
    const relations = isletRelationFields({
      status: "ready",
      value: [
        { ...islet, creature: true, specialty: true },
        {
          ...islet,
          id: 9,
          name: "心海之屿",
          creature: true,
          specialty: false,
          regions: [{ name: "禾夏H83区", exploration: true, encounter: true }],
        },
      ],
    });
    const groups = overviewFieldGroups(overview, detail, {
      ...relations,
      giftPreferences: preferences,
    });
    expect(groups[1].fields.find(({ label }) => label === "特产来源")).toMatchObject({
      kind: "inlineEntries",
      value: [
        {
          key: 28,
          note: "禾夏H83区",
          destination: { to: "/starsea/islets/$id", params: { id: "28" }, hash: "specialties" },
        },
      ],
    });
    expect(groups).toMatchObject([
      { title: "基本信息" },
      {
        title: "获取与出没",
        fields: [
          { label: "地区", value: "全地区" },
          { label: "栖息地", value: "河流、湖泊" },
          { label: "特产来源" },
          {
            kind: "inlineEntries",
            label: "出没星屿",
            value: [
              {
                key: 28,
                note: "禾夏H83区",
                destination: { params: { id: "28" }, hash: "creatures" },
              },
              {
                key: 9,
                note: "禾夏H83区 · 邂逅候选",
                destination: { params: { id: "9" }, hash: "creatures" },
              },
            ],
          },
          { label: "季节", value: "春、夏" },
          { label: "时段", kind: "content" },
          { label: "天气", value: null },
        ],
      },
      preferences,
    ]);
  });
  it("accepts positive safe integer IDs and rejects malformed addresses", () => {
    expect(parseCreaturesId("1")).toBe(1);
    for (const value of ["0", "-1", "1.5", "1e2", "01", "", "abc", "9007199254740992"]) {
      try {
        parseCreaturesId(value);
        throw new Error("Expected not found");
      } catch (error) {
        expect(isNotFound(error)).toBe(true);
      }
    }
  });
  it("shows all memberships and preserves missing item fields", () => {
    expect(creaturesDetail(data, "items", 1)).toEqual({
      kind: "item",
      record: first,
      cooking: null,
      catalogItems: data.items,
      series: data.series,
    });
    expect(creaturesDetail({ ...data, series: [] }, "items", 1)).toMatchObject({ series: [] });
  });
  it("preserves member order and distinguishes unavailable from empty members", () => {
    expect(creaturesDetail(data, "series", 3)).toMatchObject({ items: [second, first] });
    expect(
      creaturesDetail({ ...data, series: [{ ...group, creatureIds: null }] }, "series", 3),
    ).toMatchObject({ items: null });
    expect(
      creaturesDetail({ ...data, series: [{ ...group, creatureIds: [] }] }, "series", 3),
    ).toMatchObject({ items: [] });
  });
  it("treats missing records and IDs of the wrong kind as not found", () => {
    for (const [view, id] of [
      ["items", 3],
      ["series", 1],
      ["items", 999],
    ] as const) {
      try {
        creaturesDetail(data, view, id);
        throw new Error("Expected not found");
      } catch (error) {
        expect(isNotFound(error)).toBe(true);
      }
    }
  });
  it("loads real schema data and keeps network or validation failures retryable", async () => {
    vi.stubGlobal("fetch", vi.fn(fixtureRequest(catalogFixture({ creatures: data }))));
    expect(await loadCreaturesDetail("items", "1")).toMatchObject({ record: first });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 503 })));
    await expect(loadCreaturesDetail("items", "1")).rejects.toThrow("503");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}")));
    await expect(loadCreaturesDetail("items", "1")).rejects.toThrow();
  });
});
