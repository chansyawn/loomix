import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { profile } from "../profile.ts";
import {
  clientVersionMatches,
  effectiveUpdateEntries,
  readUpdateManifests,
} from "../client/versions.ts";
import type { VersionEntry } from "../client/versions.ts";
import type { ResourceChecksum } from "../workflow/hashing.ts";

export interface ConfigSourceFile {
  path: string;
  exists: boolean;
  md5?: string;
  sha256?: string;
  bytes?: number;
  matchesManifest: boolean;
}

export interface ConfigSource {
  dataRevision: number;
  branch: string;
  relativeDirectory: string;
  files: ConfigSourceFile[];
  dataBundles: ConfigSourceFile[];
  candidates: { relativeDirectory: string; files: ConfigSourceFile[] }[];
}

const configNames = ["cs.obb", "ed.obb"];
function configDirectories(manifestId: string): string[] {
  return [
    "StreamingAssets/GenerateAssets",
    "Persistent/GenerateAssets",
    `Persistent/Temp/${manifestId}/GenerateAssets`,
  ];
}

export function configChecksumPaths(gameRoot: string, manifestId: string): string[] {
  return configDirectories(manifestId).flatMap((directory) =>
    configNames.map((name) => path.join(gameRoot, directory, name)),
  );
}

function inspect(
  gameRoot: string,
  relative: string,
  expected: VersionEntry | undefined,
  checksums?: ReadonlyMap<string, ResourceChecksum>,
): ConfigSourceFile {
  if (!expected) throw new Error(`No manifest entry for ${relative}`);
  const file = path.join(gameRoot, relative);
  let checksum = checksums?.get(file);
  if (!checksum) {
    if (!fs.existsSync(file)) return { path: relative, exists: false, matchesManifest: false };
    const bytes = fs.readFileSync(file);
    checksum = {
      bytes: bytes.length,
      md5: crypto.createHash("md5").update(bytes).digest("hex"),
      sha256: crypto.createHash("sha256").update(bytes).digest("hex"),
    };
  }
  const { bytes, md5, sha256 } = checksum;
  return {
    path: relative,
    exists: true,
    bytes,
    md5,
    sha256,
    matchesManifest: bytes === expected.bytes && md5 === expected.md5,
  };
}

export function selectConfigSource(
  gameRoot: string,
  clientIni: string,
  checksums?: ReadonlyMap<string, ResourceChecksum>,
): ConfigSource {
  if (!clientVersionMatches(gameRoot, clientIni, profile))
    throw new Error("Client version and manifest revisions do not match the verified profile");
  const manifest = effectiveUpdateEntries(
    readUpdateManifests(gameRoot, profile.manifestId, ["data", "silence_data"]),
  );

  const candidates = configDirectories(profile.manifestId).map((directory) => ({
    relativeDirectory: directory,
    files: configNames.map((name) =>
      inspect(gameRoot, `${directory}/${name}`, manifest.get(`generateassets/${name}`), checksums),
    ),
  }));
  const selected = candidates.find((candidate) =>
    candidate.files.every((file) => file.matchesManifest),
  );
  if (!selected)
    throw new Error("No complete config pair matches the selected local data manifest");
  const dataBundles = [...manifest.values()]
    .filter(({ path: file }) => /^AssetBundle\/.*\.blk$/i.test(file))
    .map((entry) => {
      const bundle = inspect(gameRoot, `Persistent/${entry.path}`, entry, checksums);
      if (!bundle.matchesManifest)
        throw new Error(`Data bundle does not match data manifest: ${entry.path}`);
      return bundle;
    });
  if (!dataBundles.length) throw new Error("No data bundles in the selected local data manifest");

  return {
    dataRevision: profile.dataRevision,
    branch: profile.branch,
    relativeDirectory: selected.relativeDirectory,
    files: selected.files,
    dataBundles,
    candidates,
  };
}
