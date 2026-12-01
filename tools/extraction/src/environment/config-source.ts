import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { profile } from "../profile.ts";
import { clientVersionMatches, readVersionManifest } from "../client/versions.ts";
import type { VersionEntry } from "../client/versions.ts";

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

function inspect(
  gameRoot: string,
  relative: string,
  expected: VersionEntry | undefined,
): ConfigSourceFile {
  if (!expected) throw new Error(`No manifest entry for ${relative}`);
  const file = path.join(gameRoot, relative);
  if (!fs.existsSync(file)) return { path: relative, exists: false, matchesManifest: false };
  const bytes = fs.readFileSync(file);
  const md5 = crypto.createHash("md5").update(bytes).digest("hex");
  return {
    path: relative,
    exists: true,
    bytes: bytes.length,
    md5,
    sha256: crypto.createHash("sha256").update(bytes).digest("hex"),
    matchesManifest: bytes.length === expected.bytes && md5 === expected.md5,
  };
}

export function selectConfigSource(gameRoot: string, clientIni: string): ConfigSource {
  if (!clientVersionMatches(gameRoot, clientIni, profile))
    throw new Error("Client version and manifest revisions do not match the verified profile");
  const versions = path.join(gameRoot, "Persistent/versions", profile.manifestId);
  const manifest = readVersionManifest(path.join(versions, "data_versions.json"));
  const expected = (relative: string) => manifest.find((entry) => entry.path === relative);

  const candidates = [
    "StreamingAssets/GenerateAssets",
    "Persistent/GenerateAssets",
    `Persistent/Temp/${profile.manifestId}/GenerateAssets`,
  ].map((directory) => ({
    relativeDirectory: directory,
    files: ["cs.obb", "ed.obb"].map((name) =>
      inspect(gameRoot, `${directory}/${name}`, expected(`GenerateAssets/${name}`)),
    ),
  }));
  const selected = candidates.find((candidate) =>
    candidate.files.every((file) => file.matchesManifest),
  );
  if (!selected)
    throw new Error("No complete config pair matches the selected local data manifest");
  const dataBundles = manifest
    .filter(({ path: file }) => file.startsWith("AssetBundle/") && file.endsWith(".blk"))
    .map((entry) => {
      const bundle = inspect(gameRoot, `Persistent/${entry.path}`, entry);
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
