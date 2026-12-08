import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { within } from "../paths.ts";
import type { ClientSnapshot } from "../client/snapshot.ts";
import type { ResourceChecksum } from "../workflow/hashing.ts";
import {
  effectiveUpdateEntries,
  readUpdateManifests,
  readVersionManifest,
} from "../client/versions.ts";

export { parseVersionManifest as parseResourceManifest } from "../client/versions.ts";

interface ManifestReport {
  manifest: string;
  checked: number;
  uninstalled: string[];
  withoutChecksum: string[];
}

async function checksum(file: string): Promise<ResourceChecksum> {
  const hash = crypto.createHash("md5");
  let bytes = 0;
  for await (const chunk of fs.createReadStream(file, { highWaterMark: 1024 * 1024 })) {
    hash.update(chunk);
    bytes += chunk.length;
  }
  return { md5: hash.digest("hex"), bytes };
}

export async function validateResourceManifests(
  gameRoot: string,
  manifestId: string,
  snapshot?: ClientSnapshot,
): Promise<ManifestReport[]> {
  const updates = readUpdateManifests(gameRoot, manifestId);
  const effective = effectiveUpdateEntries(updates);
  const baseManifest = "StreamingAssets/res_versions.json";
  const manifests = [
    {
      scope: "StreamingAssets",
      manifest: baseManifest,
      entries: readVersionManifest(within(gameRoot, baseManifest)),
    },
    ...updates.map((update) => ({ ...update, scope: "Persistent" })),
  ].map(({ scope, manifest, entries }) => ({
    manifest,
    entryCount: entries.length,
    files: entries
      .filter(
        (entry) => scope !== "Persistent" || effective.get(entry.path.toLowerCase()) === entry,
      )
      .map((entry) => {
        const file = within(path.join(gameRoot, scope), entry.path);
        return { entry, file, installed: fs.existsSync(file) };
      }),
  }));
  const checksums = await snapshot?.verify(
    new Set(
      manifests.flatMap(({ files }) =>
        files.flatMap(({ file, installed }) => (installed ? [file] : [])),
      ),
    ),
  );
  const reports: ManifestReport[] = [];
  for (const { manifest, entryCount, files } of manifests) {
    let checked = 0;
    const uninstalled: string[] = [];
    const withoutChecksum: string[] = [];
    for (const { entry, file, installed } of files) {
      // 更新清单包含未变更的基础包和可选下载项。
      // 缺少覆盖文件不代表资源不存在；实际选用的来源会在提取阶段接受审计。
      if (!installed) {
        uninstalled.push(entry.path);
        continue;
      }
      // 在不区分大小写的文件系统上，清单路径可能与快照中的拼写不同。
      const { md5, bytes } = checksums?.get(file) ?? (await checksum(file));
      if (bytes !== entry.bytes || (entry.md5 !== "0" && md5 !== entry.md5))
        throw new Error(
          `Resource manifest checksum mismatch: ${file}; expected MD5 ${entry.md5}, ${entry.bytes} bytes; actual MD5 ${md5}, ${bytes} bytes`,
        );
      if (entry.md5 === "0") withoutChecksum.push(entry.path);
      else checked++;
    }
    reports.push({ manifest, checked, uninstalled, withoutChecksum });
    console.error(
      `Manifest ${manifest}: ${entryCount} entries, ${checked} installed files verified`,
    );
  }
  return reports;
}
