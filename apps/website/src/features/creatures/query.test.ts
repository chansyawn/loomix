import { describe, expect, it } from "vite-plus/test";
import type { CreatureItem, CreatureSeries } from "./model.ts";
import { filterGroups, queryCreatures } from "./query";
import { emptyQuery, missing, ungrouped } from "./search";

function item(id: number, fields: Partial<CreatureItem> = {}): CreatureItem {
  return {
    id,
    name: `生物${id}`,
    image: null,
    description: null,
    rarity: null,
    classificationTags: [],
    scientificName: null,
    habitValues: { activeTimes: [], activeWeather: [] },
    region: null,
    habitat: null,
    activeSeasons: null,
    activeTimes: null,
    activeWeather: null,
    size: null,
    ...fields,
  };
}
const items = [
  item(1, {
    name: "春鱼",
    rarity: 2,
    classificationTags: [{ value: "101", label: "水生生物" }],
    region: [{ value: "Codex_Galaxy_Hexia", label: "禾夏" }],
    habitat: [{ value: "CHabitat_Habitat_InlandRiver", label: "河流" }],
    activeSeasons: [
      { value: "Spring", label: "春季" },
      { value: "Summer", label: "夏季" },
    ],
    activeTimes: [{ value: "Codex_Time_Day", label: "白天" }],
    activeWeather: [{ value: "WeatherMode_Rain", label: "雨天" }],
  }),
  item(2, {
    name: "常见鱼",
    rarity: 0,
    classificationTags: [{ value: "101", label: "水生生物" }],
    region: [{ value: "Codex_Galaxy_All", label: "全地区" }],
    habitat: [{ value: "CHabitat_Habitat_InlandRiver", label: "河流" }],
    activeSeasons: [{ value: "AllSeason", label: "全年" }],
    activeTimes: [{ value: "Codex_Time_All", label: "全天" }],
    activeWeather: [{ value: "WeatherMode_All", label: "任意天气" }],
  }),
  item(3, {
    name: "雪虫",
    rarity: 3,
    classificationTags: [{ value: "102", label: "陆地生物" }],
    region: [{ value: "Codex_Galaxy_Starsea_Hexia", label: "禾夏H83区星屿特产" }],
    habitat: [{ value: "CHabitat_Habitat_Meadow", label: "草地" }],
    activeSeasons: [
      { value: "Winter", label: "冬季" },
      { value: "Spring", label: "春季" },
    ],
    activeTimes: [{ value: "Codex_Time_Night", label: "夜晚" }],
    activeWeather: [{ value: "WeatherMode_Snow", label: "雪天" }],
  }),
  item(4),
  item(5, {
    name: "Alpha",
    rarity: 2,
    activeSeasons: [{ value: "Summer", label: "夏季" }],
    activeTimes: [{ value: "Codex_Time_Day", label: "白天" }],
    activeWeather: [{ value: "WeatherMode_Sunny", label: "晴天" }],
  }),
];
const series: CreatureSeries[] = [
  {
    id: 100,
    name: "河流系列",
    image: null,
    description: null,
    rarity: 1,
    seriesName: null,
    creatureIds: [2, 1],
  },
  {
    id: 101,
    name: "春季系列",
    image: null,
    description: null,
    rarity: 2,
    seriesName: null,
    creatureIds: [1, 3],
  },
];
const data = { items, series };
it("尺寸可分别按最小值和最大值排序，季节遵循自然顺序", () => {
  const source = {
    ...data,
    items: [item(1), item(2, { size: { min: 1, max: 6 } }), item(3, { size: { min: 2, max: 4 } })],
  };
  const sorted = (sort: "minSize-asc" | "maxSize-asc") =>
    queryCreatures(source, "items", { ...emptyQuery(), sort }).rows.map((row) => row.id);
  expect(sorted("minSize-asc")).toEqual([2, 3, 1]);
  expect(sorted("maxSize-asc")).toEqual([3, 2, 1]);
  const seasons = queryCreatures(data, "items", emptyQuery()).groups.find(
    (group) => group.key === "seasons",
  );
  expect(seasons?.options.map((option) => option.value)).toEqual([
    "Spring",
    "Summer",
    "Winter",
    "AllSeason",
    missing,
  ]);
});

it("时段筛选保留配置键和名称", () => {
  const groups = filterGroups({
    items,
    series: [],
  });
  expect(groups.find((group) => group.key === "times")?.options).toContainEqual({
    value: "Codex_Time_Day",
    label: "白天",
  });
});

it("生物的多个地区和栖息地分别出现在筛选项中并可命中", () => {
  const creatures = {
    items: [
      item(8, {
        region: [
          { value: "East", label: "东区" },
          { value: "West", label: "西区" },
        ],
        habitat: [
          { value: "CHabitat_Habitat_InlandRiver", label: "河流" },
          { value: "Lake", label: "湖泊" },
        ],
      }),
    ],
    series: [],
  };
  const groups = filterGroups(creatures);
  for (const [key, labels] of [
    ["regions", ["East", "West"]],
    ["habitats", ["CHabitat_Habitat_InlandRiver", "Lake"]],
  ] as const) {
    expect(
      groups
        .find((group) => group.key === key)
        ?.options.map(({ value }) => value)
        .sort(),
    ).toEqual([...labels].sort());
    for (const label of labels)
      expect(queryCreatures(creatures, "items", { ...emptyQuery(), [key]: [label] }).total).toBe(1);
  }
});
const ids = (rows: { id: number }[]) => rows.map((row) => row.id);
const search = (patch: Partial<ReturnType<typeof emptyQuery>>) =>
  queryCreatures(data, "items", { ...emptyQuery(), ...patch });

describe("creature catalog", () => {
  it("returns the full catalog in original order and searches names", () => {
    expect(queryCreatures(data, "items", emptyQuery()).rows).toEqual(items);
    expect(queryCreatures(data, "series", emptyQuery()).rows).toEqual(series);
    expect(ids(search({ q: " 鱼 " }).rows)).toEqual([1, 2]);
    expect(ids(search({ q: "ALPHA" }).rows)).toEqual([5]);
    expect(search({ q: "不存在" }).total).toBe(0);
    expect(queryCreatures({ items: [], series: [] }, "items", emptyQuery()).total).toBe(0);
  });
  it("combines choices with OR and groups with AND", () => {
    expect(
      ids(
        search({
          categories: ["101", "102"],
          habitats: ["CHabitat_Habitat_InlandRiver"],
          rarities: ["2", "3"],
        }).rows,
      ),
    ).toEqual([1]);
  });
  it("matches individual seasons and includes year-round creatures", () => {
    expect(ids(search({ seasons: ["Spring"] }).rows)).toEqual([1, 2, 3]);
    expect(ids(search({ seasons: ["Summer"] }).rows)).toEqual([1, 2, 5]);
    const absent = search({ seasons: ["Autumn"] });
    expect(absent.query.seasons).toEqual([]);
    expect(ids(absent.rows)).toEqual(ids(items));
    expect(ids(search({ seasons: ["AllSeason"] }).rows)).toEqual([2]);
    expect(ids(search({ seasons: ["Summer", "Winter"] }).rows)).toEqual([1, 2, 3, 5]);
  });
  it("includes unrestricted times and weather only for concrete conditions", () => {
    expect(ids(search({ times: ["Codex_Time_Day"], weather: ["WeatherMode_Rain"] }).rows)).toEqual([
      1, 2,
    ]);
    expect(
      ids(search({ times: ["Codex_Time_Night"], weather: ["WeatherMode_Snow"] }).rows),
    ).toEqual([2, 3]);
    expect(ids(search({ weather: ["WeatherMode_Sunny"] }).rows)).toEqual([2, 5]);
    expect(ids(search({ times: ["Codex_Time_All"] }).rows)).toEqual([2]);
    expect(ids(search({ weather: ["WeatherMode_All"] }).rows)).toEqual([2]);
    expect(ids(search({ times: [missing], weather: [missing], seasons: [missing] }).rows)).toEqual([
      4,
    ]);
  });
  it("matches original region labels without inferred hierarchies", () => {
    expect(ids(search({ regions: ["Codex_Galaxy_Hexia"] }).rows)).toEqual([1]);
    expect(ids(search({ regions: ["Codex_Galaxy_All"] }).rows)).toEqual([2]);
    expect(ids(search({ regions: ["Codex_Galaxy_Starsea_Hexia"] }).rows)).toEqual([3]);
  });
  it("supports overlapping series, ungrouped records and missing attributes", () => {
    expect(ids(search({ series: ["100", "101"] }).rows)).toEqual([1, 2, 3]);
    expect(ids(search({ series: [ungrouped] }).rows)).toEqual([4, 5]);
    expect(ids(search({ rarities: [missing] }).rows)).toEqual([4]);
    expect(ids(search({ regions: [missing], habitats: [missing] }).rows)).toEqual([4, 5]);
    expect(ids(search({ categories: [missing] }).rows)).toEqual([1, 2, 3, 4, 5]);
    const groups = filterGroups(data);
    expect(groups.find((group) => group.key === "seasons")?.options).toContainEqual({
      value: "Spring",
      label: "春季",
    });
    expect(groups.find((group) => group.key === "weather")?.options).toContainEqual({
      value: "WeatherMode_Sunny",
      label: "晴天",
    });
    expect(groups.find((group) => group.key === "times")?.options).toContainEqual({
      value: missing,
      label: "未提供",
    });
  });
  it("sorts stably, keeps missing rarity last and leaves input unchanged", () => {
    expect(ids(search({ sort: "rarity-desc" }).rows)).toEqual([3, 1, 5, 2, 4]);
    expect(ids(search({ sort: "rarity-asc" }).rows)).toEqual([2, 1, 5, 3, 4]);
    const names = { items: [item(1, { name: "Beta" }), item(2, { name: "Alpha" })], series: [] };
    expect(ids(queryCreatures(names, "items", { ...emptyQuery(), sort: "name-asc" }).rows)).toEqual(
      [2, 1],
    );
    expect(
      ids(queryCreatures(names, "items", { ...emptyQuery(), sort: "name-desc" }).rows),
    ).toEqual([1, 2]);
    expect(ids(items)).toEqual([1, 2, 3, 4, 5]);
    expect(
      ids(queryCreatures(data, "series", { ...emptyQuery(), q: "春", rarities: ["2"] }).rows),
    ).toEqual([101]);
  });
});
