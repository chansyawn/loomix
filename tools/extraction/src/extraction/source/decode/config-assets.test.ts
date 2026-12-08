import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { expect, test, vi } from "vite-plus/test";
import { exportAssets } from "../../../client/anime-studio/index.ts";
import { withConfigAssets } from "./config-assets.ts";

vi.mock("../../../client/anime-studio/index.ts", () => ({ exportAssets: vi.fn() }));

test("并发导出的同名配置按原源包次序归并", async ({ onTestFinished }) => {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), "loomix-config-assets-"));
  onTestFinished(() => fs.rmSync(work, { recursive: true, force: true }));
  let secondExported!: () => void;
  const second = new Promise<void>((resolve) => {
    secondExported = resolve;
  });
  vi.mocked(exportAssets).mockImplementation(async ({ input, output, types }) => {
    if (input === "a.blk") await second;
    const directory = path.join(output, types[0]!);
    fs.mkdirSync(directory, { recursive: true });
    fs.writeFileSync(path.join(directory, "abcdef01.json"), input);
    if (input === "b.blk") secondExported();
  });
  const assets = ["b.blk", "a.blk"].map((Source, index) => ({
    Name: "abcdef01",
    Container: "",
    Type: "MiHoYoBinData",
    Source,
    PathID: `${index}`,
  }));
  const exported = await withConfigAssets(
    assets,
    work,
    (source) => source,
    (entries) =>
      entries.map(({ source, pathId, file }) => [source, pathId, fs.readFileSync(file, "utf8")]),
    2,
  );
  expect(exported).toEqual([
    ["a.blk", "1", "a.blk"],
    ["b.blk", "0", "b.blk"],
  ]);
});
