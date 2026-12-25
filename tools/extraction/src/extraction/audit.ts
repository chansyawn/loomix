import type { BinDataAsset, ConfigSource, SourceCheck, SourceAudit } from "./types.ts";
import type { ClientReadRecords } from "./model.ts";
import path from "node:path";
import { profile } from "../profile.ts";
import type { ClientSnapshot } from "../client/snapshot.ts";
import { readJson, writeJson } from "../workflow/json.ts";
import { hashFile } from "../workflow/hashing.ts";
import { manifestEntry, readManifestMaps } from "../client/versions.ts";
import { dyeingSourceFiles } from "./source/hair-dyeing/inputs.ts";
import { vignetteSourceFiles } from "./source/vignettes/inputs.ts";

export async function audit(
  work: string,
  snapshot: ClientSnapshot,
  sourceRoot: string,
  { imageObjects, lifeGuide }: Pick<ClientReadRecords, "imageObjects" | "lifeGuide">,
) {
  const root = snapshot.resolvePath(profile.paths.gameRoot);
  const manifests = readManifestMaps(root, profile.manifestId);
  const bindata = readJson<BinDataAsset[]>(path.join(sourceRoot, "bindata-manifest.json"));
  const videos = new Set(lifeGuide.videos.map((video) => video.path));
  const sourceFiles = new Set([
    ...imageObjects.map((image) => image.source),
    ...videos,
    ...bindata.map((asset) => asset.Source),
    ...dyeingSourceFiles(sourceRoot),
    ...vignetteSourceFiles(sourceRoot),
  ]);
  const records: SourceCheck[] = [];
  const configChecks: SourceAudit["configChecks"] = [];
  const configuration = readJson<ConfigSource>(
    path.join(sourceRoot, "prepared", "active-config-source.json"),
  );
  const configFiles = configuration.files.map((selected) => ({
    selected,
    file: snapshot.resolvePath(
      `${profile.paths.gameRoot}/${configuration.relativeDirectory}/${path.basename(selected.file)}`,
    ),
  }));
  const packages = [...sourceFiles].map((source) => {
    const [, gameRoot, scope, relative] = source.match(/^([^/]+)\/([^/]+)\/(.+)$/) ?? [];
    if (
      gameRoot !== profile.paths.gameRoot ||
      !relative ||
      (scope !== "StreamingAssets" && scope !== "Persistent")
    )
      throw new Error(`Invalid package source: ${source}`);
    return {
      source,
      file: snapshot.resolvePath(source),
      expected: videos.has(source)
        ? (manifestEntry(manifests, "Persistent", relative) ??
          manifestEntry(manifests, scope, relative))
        : manifestEntry(manifests, scope, relative),
    };
  });
  const verified = await snapshot.verify(
    new Set([...configFiles, ...packages].map(({ file }) => file)),
  );
  async function checksum(file: string) {
    // 路径拼写与快照不同时，仍须校验文件系统实际解析到的源文件。
    const result = verified.get(file);
    if (result) return result;
    const { bytes, md5 } = await hashFile(file, true);
    if (!md5) throw new Error(`Missing source checksum: ${file}`);
    return { bytes, md5 };
  }
  for (const { selected, file } of configFiles) {
    const { md5, bytes } = await checksum(file);
    const expected = manifestEntry(
      manifests,
      "Persistent",
      `GenerateAssets/${path.basename(selected.file)}`,
    );
    configChecks.push({
      file: selected.file,
      md5,
      size: bytes,
      matchesManifest:
        !!expected && expected.md5 === md5 && expected.bytes === bytes && selected.md5 === md5,
    });
  }
  for (const { source, expected, file } of packages) {
    const { md5, bytes: size } = await checksum(file);
    records.push({
      source,
      expected,
      md5,
      size,
      matchesManifest: !!expected && expected.md5 === md5 && expected.bytes === size,
    });
  }
  console.error(`  Source packages ${records.length}/${packages.length}`);
  const report = {
    passed: [...records, ...configChecks].every((r) => r.matchesManifest),
    checkedPackages: records.length,
    records,
    configChecks,
  };
  writeJson(path.join(work, "source-audit.json"), report);
  if (!report.passed) throw new Error("Source package checksum mismatch; see source-audit.json");
}
