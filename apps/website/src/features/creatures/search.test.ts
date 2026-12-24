import { expect, test } from "vite-plus/test";
import { emptyQuery, creaturesSearchSchema as schema } from "./search";
test("按字段校验并保留有效选项", () => {
  expect(
    schema.parse({
      q: [],
      sort: "toString",
      categories: ["101", "invalid", "101"],
      seasons: ["Spring", "invalid", "AllSeason"],
      times: ["Codex_Time_Day", "invalid"],
      weather: ["WeatherMode_Rain", "WeatherMode_Unknown", "WeatherMode_All", false],
      rarities: ["0", "9", "__missing", "0"],
      habitats: "河流",
      regions: ["Codex_Galaxy_Hexia", 1, "", "Codex_Galaxy_Hexia"],
    }),
  ).toEqual({
    view: "items",
    layout: "grid",
    ...emptyQuery(),
    categories: ["101"],
    seasons: ["Spring", "AllSeason"],
    times: ["Codex_Time_Day"],
    weather: ["WeatherMode_Rain", "WeatherMode_All"],
    rarities: ["0", "__missing"],
    regions: ["Codex_Galaxy_Hexia"],
  });
});
test("系列丢弃单品专属条件", () => {
  expect(
    schema.parse({
      view: "series",
      q: "春",
      rarities: ["1"],
      categories: ["301"],
      regions: ["Codex_Galaxy_Hexia"],
      sort: "minSize-desc",
    }),
  ).toEqual({ view: "series", layout: "grid", ...emptyQuery(), q: "春", rarities: ["1"] });
});
