import { expect, it } from "vite-plus/test";
import { cardSubtitle, missingSortField } from "./display-values";
import { areaLoadSubtitle } from "./area-load";

it("只有非空结果的整个比较字段都缺值时才统一说明，零值仍可比较", () => {
  const columns = [{ id: "areaLoad", value: (row: { load?: number | null }) => row.load }];
  const unavailable = [{ load: null }, {}];
  expect(missingSortField(unavailable, columns, "areaLoad-asc")).toBe("areaLoad");
  expect(missingSortField([...unavailable, { load: 0 }], columns, "areaLoad-desc")).toBeUndefined();
  expect(missingSortField([], columns, "areaLoad-asc")).toBeUndefined();
  expect(missingSortField(unavailable, columns, "original")).toBeUndefined();
  expect(missingSortField(unavailable, columns, "name-asc")).toBeUndefined();
  expect(areaLoadSubtitle(0, "areaLoad-asc")).toBe("负荷 0");
  expect(areaLoadSubtitle(undefined, "areaLoad-desc")).toBe("未提供");
  expect(areaLoadSubtitle(null, "original")).toBeNull();
});

it("单品副标题略过空值和重复项，按展示顺序取前两个字段", () => {
  expect(cardSubtitle([null, undefined, "  "])).toBeUndefined();
  expect(cardSubtitle([" 矿产 ", "矿产", null], "second")).toBe("矿产");
  expect(cardSubtitle([null, "小型", "小型", "淡水", "白天"])).toEqual({
    primary: "小型",
    suffix: "淡水",
  });
});

it("优先比较的字段保留原来的前后顺序，缺少另一项时可独立展示", () => {
  expect(cardSubtitle(["桌子", "2 × 3"], "second")).toEqual({ prefix: "桌子", primary: "2 × 3" });
  expect(cardSubtitle(["2 × 3", "桌子"])).toEqual({ primary: "2 × 3", suffix: "桌子" });
  expect(cardSubtitle([undefined, "2 × 3"], "second")).toBe("2 × 3");
});
