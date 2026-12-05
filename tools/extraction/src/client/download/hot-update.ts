import fs from "node:fs";
import { z } from "zod";
import { within } from "../../paths.ts";
import { runProcess } from "../../workflow/process.ts";
import { digest } from "../../workflow/hashing.ts";
import { cloneFile } from "../../workflow/copy.ts";
import type { ClientSnapshot } from "../snapshot.ts";
import {
  effectiveUpdateEntries,
  parseVersionManifest,
  type ChannelName,
  type VersionEntry,
} from "../versions.ts";
import { fetchBytes, platform, type Channel } from "./dispatch.ts";
import { checkBytes, forEachFile, matches, stageFile, validateEntry, verifyFile } from "./files.ts";

const md5 = z.string().regex(/^[a-f0-9]{32}$/);
const revisionSchema = z.object({
  revision: z.number().int().positive(),
  branch: z.string(),
  platform: z.literal(platform),
  suffix: z.string().nullish(),
  version_file_md5: md5,
  version_file_size: z.number().int().nonnegative(),
});
const catalogSchema = z.object({
  catalog_file_md5: md5,
  catalog_file_size: z.number().int().nonnegative(),
});

async function channelManifest(channel: Channel) {
  const revisionFile = `${channel.name}_revision.json`;
  const manifestFile = `${channel.name}_versions.json`;
  const revisionBytes = await fetchBytes(channel.directory + revisionFile);
  const revisionInfo: unknown = JSON.parse(revisionBytes.toString());
  const revision = revisionSchema.parse(revisionInfo);
  if (
    revision.revision !== channel.revision ||
    revision.branch !== channel.branch ||
    (revision.suffix != null && revision.suffix !== channel.suffix)
  )
    throw new Error(`Revision mismatch for ${channel.name}`);
  const raw = await fetchBytes(channel.directory + manifestFile);
  checkBytes(
    raw,
    { bytes: revision.version_file_size, md5: revision.version_file_md5 },
    manifestFile,
  );
  if (channel.manifest) checkBytes(raw, channel.manifest, manifestFile);
  const metadata = new Map([
    [revisionFile, revisionBytes],
    [manifestFile, raw],
  ]);
  if (channel.name === "res") {
    const { catalog_file_md5, catalog_file_size } = catalogSchema.parse(revisionInfo);
    const name = "res_package_catalog.json";
    const catalog = await fetchBytes(channel.directory + name);
    checkBytes(catalog, { bytes: catalog_file_size, md5: catalog_file_md5 }, name);
    metadata.set(name, catalog);
  }
  const entries = parseVersionManifest(raw.toString());
  const seen = new Set<string>();
  for (const entry of entries) {
    validateEntry(entry);
    const key = entry.path.toLowerCase();
    if (seen.has(key)) throw new Error(`Duplicate file in ${manifestFile}: ${entry.path}`);
    seen.add(key);
  }
  return { name: channel.name, channel, entries, metadata, checksum: revision.version_file_md5 };
}

export async function prepareHotUpdate(channels: Channel[]) {
  const manifests = await Promise.all(channels.map(channelManifest));
  const identity = manifests.map(({ channel, metadata }) => ({
    name: channel.name,
    suffix: channel.suffix,
    files: Array.from(metadata, ([name, bytes]) => [name, digest(bytes)]),
  }));
  return { manifests, identity };
}

type Source = "persistent" | "streaming" | "copied_from_base" | "snapshot" | "downloaded";
interface Report {
  revision: number;
  branch: string;
  suffix: string;
  directory: string;
  manifest_md5: string;
  records: number;
  files: Partial<Record<Source | "superseded" | "other_voice", number>>;
  downloaded_bytes?: number;
}

async function materialize(
  gameData: string,
  channel: Channel,
  entry: VersionEntry,
  scratch: string,
  previous?: ClientSnapshot,
): Promise<{ source: Source; file: string }> {
  const target = within(gameData, `Persistent/${entry.path}`);
  if (await matches(entry, target)) return { source: "persistent", file: target };
  const base = within(gameData, `StreamingAssets/${entry.path}`);
  if (!fs.existsSync(target) && (await matches(entry, base))) {
    if (channel.name === "res") return { source: "streaming", file: base };
    await stageFile(entry, target, (temp) => cloneFile(base, temp), scratch);
    return { source: "copied_from_base", file: target };
  }
  const old = previous?.findFile(`PetitPlanet_Data/Persistent/${entry.path}`);
  if (old && (await matches(entry, old))) {
    await stageFile(entry, target, (temp) => cloneFile(old, temp), scratch);
    return { source: "snapshot", file: target };
  }
  const url = channel.directory + entry.path.split("/").map(encodeURIComponent).join("/");
  await stageFile(
    entry,
    target,
    (temp) =>
      runProcess("curl", [
        "--fail",
        "--silent",
        "--show-error",
        "--location",
        "--proto",
        "=https",
        "--proto-redir",
        "=https",
        "--retry",
        "4",
        "--retry-all-errors",
        "--connect-timeout",
        "15",
        "--max-time",
        "300",
        "--output",
        temp,
        url,
      ]),
    scratch,
  );
  return { source: "downloaded", file: target };
}

export async function installHotUpdate(
  gameData: string,
  manifestId: string,
  update: Awaited<ReturnType<typeof prepareHotUpdate>>,
  work: string,
  jobs: number,
  previous?: ClientSnapshot,
) {
  const versions = within(gameData, `Persistent/versions/${manifestId}`);
  const reports = new Map<ChannelName, Report>();
  const effective = effectiveUpdateEntries(update.manifests);
  const files: { entry: VersionEntry; channel: Channel; report: Report }[] = [];
  fs.mkdirSync(versions, { recursive: true });
  for (const { channel, entries, checksum, metadata } of update.manifests) {
    for (const [name, bytes] of metadata) fs.writeFileSync(within(versions, name), bytes);
    const report: Report = {
      revision: channel.revision,
      branch: channel.branch,
      suffix: channel.suffix,
      directory: channel.directory,
      manifest_md5: checksum,
      records: entries.length,
      files: {},
    };
    reports.set(channel.name, report);
    for (const entry of entries) {
      if (/^AudioAssets\/Windows\/(?:English\(US\)|Japanese|Korean)\//.test(entry.path)) {
        report.files.other_voice = (report.files.other_voice ?? 0) + 1;
        continue;
      }
      if (effective.get(entry.path.toLowerCase()) === entry) files.push({ entry, channel, report });
      else report.files.superseded = (report.files.superseded ?? 0) + 1;
    }
  }
  const installed: { entry: VersionEntry; file: string }[] = [];
  await forEachFile(files, jobs, async ({ entry, channel, report }) => {
    const { source, file } = await materialize(gameData, channel, entry, work, previous);
    report.files[source] = (report.files[source] ?? 0) + 1;
    if (source === "downloaded")
      report.downloaded_bytes = (report.downloaded_bytes ?? 0) + entry.bytes;
    installed.push({ entry, file });
  });
  await forEachFile(installed, jobs, ({ entry, file }) => verifyFile(entry, file));
  return { hot_update: Object.fromEntries(reports), effective_files: files.length };
}
