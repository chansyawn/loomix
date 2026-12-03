import { expect, it } from "vite-plus/test";
import { commonListColumns, textColumn } from "./table-columns";

it("keeps the lead column and requires known values for more than half of the full view", () => {
  const rows = [
    { name: "甲", count: 0, habitat: "河流" },
    { name: "乙", count: 1, habitat: "湖泊" },
    { name: "丙", count: 2, habitat: "" },
    { name: "丁", count: null, habitat: " " },
  ];
  type Entry = (typeof rows)[number];
  const columns = [
    textColumn<Entry>("name", "名称", 176, (row) => row.name),
    textColumn<Entry>("count", "数量", 112, (row) => row.count),
    textColumn<Entry>("habitat", "栖息地", 112, (row) => row.habitat),
    textColumn<Entry>("limited", "专属字段", 112, () => "已知", {
      applies: (row) => row.name === "甲",
    }),
  ];
  expect(commonListColumns(rows, columns).map(({ id }) => id)).toEqual(["name", "count"]);
  expect(commonListColumns([], columns).map(({ id }) => id)).toEqual(["name"]);
});
