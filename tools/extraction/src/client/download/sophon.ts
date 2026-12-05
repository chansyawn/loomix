import fs from "node:fs";
import { execa } from "execa";
import { z } from "zod";
import { within } from "../../paths.ts";
import { runProcess } from "../../workflow/process.ts";
import type { VersionEntry } from "../versions.ts";
import { checkBytes, forEachFile, pin, validateEntry, verifyFile } from "./files.ts";
import { Message } from "./protobuf.ts";

const buildSchema = z.object({
  tag: z.string().min(1),
  build_id: z.string().min(1),
  manifests: z.array(
    z.object({
      matching_field: z.string(),
      manifest: z.object({
        checksum: z.string().regex(/^[a-f0-9]{32}$/),
        uncompressed_size: z.number().int().nonnegative(),
      }),
      stats: z.object({
        file_count: z.number().int().nonnegative(),
        uncompressed_size: z.number().int().nonnegative(),
      }),
    }),
  ),
});

export async function installBase(run: string, sophon: string, jobs: number) {
  const { stdout } = await execa(sophon, [
    "api",
    "get-sophon-build",
    "hyg_cn",
    "--cn",
    "--format",
    "json",
  ]);
  const build = buildSchema.parse(JSON.parse(stdout));
  const work = within(run, "work");
  pin(within(work, "base-build.json"), build.build_id);
  const manifestDir = within(work, "manifests");
  const game = within(run, "game");
  await runProcess(
    sophon,
    [
      "install",
      "--cn",
      "--mode",
      "full",
      "--voice-pack",
      "zh-cn",
      "--plain",
      "--manifest-cache-dir",
      manifestDir,
      "--cache-directory",
      within(work, "cache"),
      "--state-directory",
      within(work, "state"),
      "--disk-cache-gib",
      "1",
      "hyg_cn",
      game,
    ],
    { logFile: within(run, "sophon.log") },
  );
  const entries = new Map<string, VersionEntry>();
  const packs: Record<string, { files: number; bytes: number; manifest_md5: string }> = {};
  for (const category of ["game", "zh-cn"]) {
    const spec = build.manifests.find((item) => item.matching_field === category);
    if (!spec) throw new Error(`Missing Sophon manifest: ${category}`);
    const { checksum, uncompressed_size } = spec.manifest;
    const raw = fs.readFileSync(within(manifestDir, checksum));
    checkBytes(raw, { bytes: uncompressed_size, md5: checksum }, category);
    const records = new Message(raw).messages(1);
    let size = 0;
    for (const record of records) {
      const entry = { path: record.text(1), bytes: record.integer(4, 0), md5: record.text(5) };
      validateEntry(entry);
      const previous = entries.get(entry.path);
      if (previous && (previous.md5 !== entry.md5 || previous.bytes !== entry.bytes))
        throw new Error(`Conflicting Sophon records: ${entry.path}`);
      entries.set(entry.path, entry);
      size += entry.bytes;
    }
    if (spec.stats.file_count !== records.length || spec.stats.uncompressed_size !== size)
      throw new Error(`Sophon manifest totals differ: ${category}`);
    packs[category] = { files: records.length, bytes: size, manifest_md5: checksum };
  }
  await forEachFile(entries.values(), jobs, (entry) => verifyFile(entry, within(game, entry.path)));
  console.log(`基础包校验通过，共 ${entries.size} 个文件`);
  return { tag: build.tag, build: build.build_id, packs };
}
