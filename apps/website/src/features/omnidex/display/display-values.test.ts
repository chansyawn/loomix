import { expect, it } from "vite-plus/test";
import { cardSubtitle } from "./display-values";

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
