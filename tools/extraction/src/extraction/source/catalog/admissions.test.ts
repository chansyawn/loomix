import { createGameplayTagIndex } from "@loomix/schema/gameplay-tags";
import { expect, test } from "vite-plus/test";
import { classify } from "./scope.ts";
import { parseAdmissions } from "./admissions.ts";
import { catalogSource } from "../../../profile.ts";
import type { SupplementalAdmissions } from "./admissions.ts";
import type { Row, TableRow } from "../../types.ts";

function fixture() {
  const names = new Map([
    [1, "图鉴植物"],
    [2, "苹果"],
    [3, "未核验食物"],
  ]);
  const rows = [{ root: 96, rowOffset: 1 }];
  const main = new Map([...names.keys()].map((id) => [id, { root: 327, rowOffset: id }]));
  const tables = {
    rows: () => rows,
    id: (row: TableRow) => row.rowOffset,
    uint: (row: Row, field: number) => (row?.root === 125 && field === 4 ? row.rowOffset : 0),
    byte: () => 0,
    text: (row: Row) => (row ? (names.get(row.rowOffset) ?? null) : null),
  };
  const vocabulary = {
    tags: (row: Row, field: number) =>
      row?.rowOffset === 3 ? (field === 6 ? ["食物"] : ["神秘菜肴"]) : ["采摘"],
    tagIndex: createGameplayTagIndex([]),
    renderTags: () => "采摘材料",
    setTags: {},
    subgroups: [{ id: 304, group: 2, name: "采摘材料", filters: ["采摘"] }],
    groupNames: { 2: "plants.item" as const },
  };
  const data: SupplementalAdmissions = {
    schemaVersion: 1,
    source: { ...catalogSource },
    confirmation: { kind: "manual", note: "用户确认已实装及指定分类" },
    entries: [{ id: 2, expectedName: "苹果", category: "plants", subcategory: "采摘材料" }],
  };
  const admissions = () => parseAdmissions(Buffer.from(JSON.stringify(data)));
  return {
    data,
    main,
    names,
    rows,
    admissions,
    run: (recipes: TableRow[] = []) =>
      classify(
        tables,
        vocabulary,
        main,
        admissions(),
        new Map(rows.map((row) => [tables.id(row), row])),
        { admitted: new Map(), investigation: [] },
        recipes,
      ),
  };
}
test("神秘菜肴须同时具备食物标签、神秘分类与配方产物关系", () => {
  const source = fixture();
  const recipe = { root: 125, rowOffset: 3 };
  expect(source.run().ids.has(3)).toBe(false);
  expect(source.run([{ ...recipe, rowOffset: 2 }]).mysteryDishes.size).toBe(0);
  const result = source.run([recipe]);
  expect(result.groups.get(3)).toBe("dishes.item");
  expect(result.admissionEvidence.find((entry) => entry.id === 3)).toMatchObject({
    encyclopedia: { state: "absent" },
    admissionSources: [{ kind: "mysteryDish", rows: [{ table: 327 }, { table: 125 }] }],
  });
  expect(() => source.run([recipe, recipe])).toThrow(/Conflicting mystery dish/);
});
test("admission is encyclopedia union confirmed IDs, never all named main items", () => {
  const f = fixture();
  const scope = f.run();
  expect([...scope.ids]).toEqual([1, 2]);
  expect(scope.ids.has(3)).toBe(false);
  expect(scope.groups.get(2)).toBe("plants.item");
  expect(scope.categories.get(2)).toBe("采摘材料");
  expect(scope.admissionEvidence[1]).toEqual({
    id: 2,
    admissionSources: [
      {
        kind: "manual",
        file: "supplemental-admissions.json",
        pointer: "/entries/0",
        sha256: f.admissions().sha256,
      },
    ],
    encyclopedia: { state: "absent", file: "prepared/ed.obb", table: 96 },
  });
});
test("overlapping admission yields one record and preserves both sources", () => {
  const f = fixture();
  f.data.entries = [{ ...f.data.entries[0], id: 1, expectedName: "图鉴植物" }];
  const scope = f.run();
  expect([...scope.ids]).toEqual([1]);
  expect(scope.admissionEvidence[0].admissionSources.map((s) => s.kind)).toEqual([
    "encyclopedia",
    "manual",
  ]);
  expect(scope.admissionEvidence[0].encyclopedia).toMatchObject({ state: "present", listed: true });
});
test.each(["category", "subcategory"])("rejects overlapping %s conflicts", (field) => {
  const f = fixture();
  f.data.entries = [{ ...f.data.entries[0], id: 1, expectedName: "图鉴植物" }];
  Object.assign(f.data.entries[0], { [field]: field === "category" ? "miscellaneous" : "作物" });
  expect(f.run).toThrow(/classification conflict/);
});
test("rejects missing main identity and expected name mismatch", () => {
  const f = fixture();
  f.names.set(2, "新名称");
  expect(f.run).toThrow(/name mismatch/);
  f.main.delete(2);
  expect(f.run).toThrow(/No main item/);
});
test("rejects mismatched versions and duplicate supplemental IDs", () => {
  const f = fixture();
  f.data.source.dataRevision++;
  expect(f.admissions).toThrow(/version mismatch/);
  f.data.source = { ...catalogSource };
  f.data.entries.push({ ...f.data.entries[0] });
  expect(f.admissions).toThrow(/Duplicate supplemental ID/);
});
test("frozen confirmation bytes determine identity even when only rationale changes", () => {
  const f = fixture();
  const before = f.admissions().sha256;
  f.data.confirmation.note += "，再次核验";
  expect(f.admissions().sha256).not.toBe(before);
});
