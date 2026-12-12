import { describe, expect, it } from "vite-plus/test";
import { creaturesSearchSchema, emptyQuery, updateViewQuery } from "./search";

describe("creature URL state", () => {
  it("restores defaults for missing or malformed view objects", () => {
    const defaults = { view: "items", items: emptyQuery(), series: emptyQuery() };
    expect(creaturesSearchSchema.parse({})).toEqual(defaults);
    for (const value of [null, [], "invalid", 42, true])
      expect(creaturesSearchSchema.parse({ view: "invalid", items: value, series: value })).toEqual(
        defaults,
      );
  });
  it("normalizes invalid fields without discarding valid choices", () => {
    expect(
      creaturesSearchSchema.parse({
        items: {
          q: 12,
          sort: "toString",
          categories: ["101", "invalid", "101"],
          seasons: ["Spring", "invalid", "AllSeason"],
          times: ["Codex_Time_Day", "invalid"],
          weather: ["WeatherMode_Rain", "WeatherMode_Unknown", "WeatherMode_All", false],
          qualities: ["0", "9", "__missing", "0"],
          habitats: "河流",
          regions: ["Codex_Galaxy_Hexia", 1, "", "Codex_Galaxy_Hexia"],
        },
      }).items,
    ).toEqual({
      ...emptyQuery(),
      categories: ["101"],
      seasons: ["Spring", "AllSeason"],
      times: ["Codex_Time_Day"],
      weather: ["WeatherMode_Rain", "WeatherMode_All"],
      qualities: ["0", "__missing"],
      regions: ["Codex_Galaxy_Hexia"],
    });
  });
  it("keeps independent queries and strips unsupported series filters", () => {
    const state = creaturesSearchSchema.parse({
      view: "series",
      items: { q: "鱼", seasons: ["Winter"] },
      series: { q: "春", qualities: ["1"], regions: ["Codex_Galaxy_Hexia"], page: 2 },
    });
    expect(state.series).toEqual({ ...emptyQuery(), q: "春", qualities: ["1"] });
    const updated = updateViewQuery(state, { q: "星屿" });
    expect(updated.series.q).toBe("星屿");
    expect(updated.items).toEqual(state.items);
    expect(creaturesSearchSchema.parse(JSON.parse(JSON.stringify(updated)))).toEqual(updated);
  });
});
