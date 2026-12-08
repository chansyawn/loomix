import fs from "node:fs";
import { z } from "zod";
import { within } from "../paths.ts";
import { errorCode } from "../workflow/errors.ts";

export interface VersionEntry {
  path: string;
  md5: string;
  bytes: number;
}

export interface ClientRevisions {
  data: { revision: number; branch: string };
  resource: { revision: number };
}

export interface ClientLayout {
  gameRoot: string;
  clientIni: string;
}

export const clientLayout = {
  gameRoot: "PetitPlanet_Data",
  clientIni: "config.ini",
} satisfies ClientLayout;

export interface ClientVersion {
  gameVersion: string;
  branch: string;
  dataRevision: number;
  resourceRevision: number;
  manifestId: string;
}

export const clientVersionPattern = String.raw`\d+(?:\.\d+)+`;
export const clientVersionLabelPattern = `${clientVersionPattern}(?:-d\\d+-r\\d+-m\\d+)?`;
const gameVersionPattern = new RegExp(`^${clientVersionPattern}$`);
const revisionSchema = z.object({ revision: z.number().int().nonnegative() });
const dataRevisionSchema = revisionSchema.extend({ branch: z.string().trim().min(1) });

export interface ManifestMaps {
  base: Map<string, VersionEntry>;
  persistent: Map<string, VersionEntry>;
}

const channels = ["res", "data", "silence_data"] as const;
export type ChannelName = (typeof channels)[number];

export function parseVersionManifest(text: string): VersionEntry[] {
  const lines = text.trim().split(/\r?\n/);
  const header = lines.shift();
  const hasPackageId = header === "FilePath,md5,FileSize,packageId";
  if (!hasPackageId && header !== "FilePath,md5,FileSize")
    throw new Error("Invalid resource manifest header");
  const seen = new Set<string>();
  return lines.map((line) => {
    const columns = line.split(",");
    const [file, md5, size, packageId] = columns;
    const bytes = Number(size);
    if (
      !file ||
      file.startsWith("/") ||
      file.includes("\\") ||
      file.split("/").includes("..") ||
      !(md5 === "0" || /^[a-f0-9]{32}$/.test(md5)) ||
      !Number.isSafeInteger(bytes) ||
      bytes < 0 ||
      columns.length !== (hasPackageId ? 4 : 3) ||
      (hasPackageId && (!/^\d+$/.test(packageId) || !Number.isSafeInteger(Number(packageId)))) ||
      seen.has(file)
    )
      throw new Error(`Invalid resource manifest entry: ${line}`);
    seen.add(file);
    return { path: file, md5, bytes };
  });
}

export function readVersionManifest(file: string): VersionEntry[] {
  return parseVersionManifest(fs.readFileSync(file, "utf8"));
}

export function readClientVersion(clientIni: string): string {
  const version = fs
    .readFileSync(clientIni, "utf8")
    .match(/^game_version=(.*)$/m)?.[1]
    .trim();
  if (!version) throw new Error(`Missing game_version in ${clientIni}`);
  if (!gameVersionPattern.test(version)) throw new Error(`Invalid game_version in ${clientIni}`);
  return version;
}

function readOptionalMetadata(file: string): string | undefined {
  try {
    return fs.readFileSync(file, "utf8");
  } catch (error) {
    if (errorCode(error) !== "ENOENT") throw error;
  }
}

export function readRevisions(versionsDirectory: string): ClientRevisions | undefined {
  const data = readOptionalMetadata(within(versionsDirectory, "data_revision.json"));
  const resource = readOptionalMetadata(within(versionsDirectory, "res_revision.json"));
  if (data === undefined && resource === undefined) return;
  if (data === undefined || resource === undefined)
    throw new Error(`Incomplete revisions in ${versionsDirectory}`);
  return {
    data: dataRevisionSchema.parse(JSON.parse(data)),
    resource: revisionSchema.parse(JSON.parse(resource)),
  };
}

export function clientVersionMatches(
  gameRoot: string,
  clientIni: string,
  expected: ClientVersion,
): boolean {
  if (readClientVersion(clientIni) !== expected.gameVersion) return false;
  const revisions = readRevisions(within(gameRoot, `Persistent/versions/${expected.manifestId}`));
  return (
    revisions?.data.revision === expected.dataRevision &&
    revisions.data.branch === expected.branch &&
    revisions.resource.revision === expected.resourceRevision
  );
}

export function clientVersionLabel(root: string, layout: ClientLayout): string {
  const version = readClientVersion(within(root, layout.clientIni));
  const gameRoot = within(root, layout.gameRoot);
  if (!fs.lstatSync(gameRoot).isDirectory()) throw new Error(`Invalid client layout: ${gameRoot}`);
  const versions = within(gameRoot, "Persistent/versions");
  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(versions, { withFileTypes: true });
  } catch (error) {
    if (errorCode(error) !== "ENOENT") throw error;
    return version;
  }
  const labels = [];
  for (const entry of entries) {
    if (!entry.isDirectory() || !/^\d+$/.test(entry.name)) continue;
    const revisions = readRevisions(within(versions, entry.name));
    if (revisions)
      labels.push(
        `${version}-d${revisions.data.revision}-r${revisions.resource.revision}-m${entry.name}`,
      );
  }
  return labels.length === 1 ? labels[0] : version;
}

export function readUpdateManifests(
  gameRoot: string,
  manifestId: string,
  names: readonly ChannelName[] = channels,
) {
  return names.flatMap((name) => {
    const manifest = `Persistent/versions/${manifestId}/${name}_versions.json`;
    const file = within(gameRoot, manifest);
    const text =
      name === "silence_data" ? readOptionalMetadata(file) : fs.readFileSync(file, "utf8");
    return text === undefined ? [] : [{ name, manifest, entries: parseVersionManifest(text) }];
  });
}

export function effectiveUpdateEntries(
  manifests: readonly { name: ChannelName; entries: readonly VersionEntry[] }[],
): Map<string, VersionEntry> {
  const effective = new Map<string, VersionEntry>();
  for (const name of channels) {
    const manifest = manifests.find((item) => item.name === name);
    for (const entry of manifest?.entries ?? []) effective.set(entry.path.toLowerCase(), entry);
  }
  return effective;
}

export function readManifestMaps(gameRoot: string, manifestId: string): ManifestMaps {
  return {
    base: new Map(
      readVersionManifest(within(gameRoot, "StreamingAssets/res_versions.json")).map((entry) => [
        entry.path.toLowerCase(),
        entry,
      ]),
    ),
    persistent: effectiveUpdateEntries(readUpdateManifests(gameRoot, manifestId)),
  };
}

export function manifestEntry(
  maps: ManifestMaps,
  scope: "StreamingAssets" | "Persistent",
  file: string,
): VersionEntry | undefined {
  return (scope === "Persistent" ? maps.persistent : maps.base).get(file.toLowerCase());
}
