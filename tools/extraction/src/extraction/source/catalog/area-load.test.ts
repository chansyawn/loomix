import { expect, test } from "vite-plus/test";
import type { SourceProof } from "../../model.ts";
import { createFixture } from "../neighbors/fixtures/tables.ts";
import { areaLoadReader } from "./area-load.ts";

test("区域负荷只匹配主实体，区分零值、仅有掉落物和重复配置", (context) => {
  const fixture = createFixture({
    327: [
      [1, null, 77],
      [2, null, 9],
      [3, null, 9],
    ],
    209: [
      [1, 72],
      [1, 77],
      [1, 101],
      [2, 9],
      [2, 101],
      [3, 9],
    ],
  });
  context.onTestFinished(fixture.cleanup);
  const { tables } = fixture.input;
  const data = { tables, main: tables.byId(327) };
  const source = {
    kind: "assetJson" as const,
    source: "bundle",
    file: "prepared/area-load.json",
    pathId: "1",
    sha256: "c".repeat(64),
  };
  const loads = [
    { id: 1, type: 72, loadValue: 100 },
    { id: 1, type: 77, loadValue: 375 },
    { id: 1, type: 101, loadValue: 100 },
    { id: 2, type: 101, loadValue: 100 },
    { id: 3, type: 9, loadValue: 0 },
  ];
  const proofs: SourceProof[] = [];
  const read = areaLoadReader(data, { data: loads, source }, proofs);
  expect([read(1), read(2), read(3)]).toEqual([375, null, 0]);
  expect(proofs.map((proof) => proof.status)).toEqual(["confirmed", "absent", "confirmed"]);
  expect(proofs[0]?.sources.at(-1)).toEqual({ ...source, pointer: "/1/loadValue" });
  expect(() => areaLoadReader(data, { data: [...loads, loads[1]], source }, [])).toThrow(
    "Duplicate entity area load",
  );
  expect(() =>
    areaLoadReader(data, { data: [{ id: 3, type: 9, loadValue: -1 }], source }, []),
  ).toThrow();
});
