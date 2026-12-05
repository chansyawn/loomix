import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import { within } from "../../paths.ts";
import { runProcess } from "../../workflow/process.ts";
import { parseVersionManifest, type VersionEntry } from "../versions.ts";
import { fetchBytes, platform, type Channel, type ChannelName } from "./dispatch.ts";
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

async function channelManifest(channel: Channel, staging: string) {
  const revisionFile = `${channel.name}_revision.json`;
  const manifestFile = `${channel.name}_versions.json`;
  const revisionBytes = await fetchBytes(channel.directory + revisionFile);
  const metadata: unknown = JSON.parse(revisionBytes.toString());
  const revision = revisionSchema.parse(metadata);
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
  if (channel.name === "res") {
    const { catalog_file_md5, catalog_file_size } = catalogSchema.parse(metadata);
    const name = "res_package_catalog.json";
    const catalog = await fetchBytes(channel.directory + name);
    checkBytes(catalog, { bytes: catalog_file_size, md5: catalog_file_md5 }, name);
    fs.writeFileSync(path.join(staging, name), catalog);
  }
  const entries = parseVersionManifest(raw.toString());
  const seen = new Set<string>();
  for (const entry of entries) {
    validateEntry(entry);
    const key = entry.path.toLowerCase();
    if (seen.has(key)) throw new Error(`Duplicate file in ${manifestFile}: ${entry.path}`);
    seen.add(key);
  }
  fs.writeFileSync(path.join(staging, revisionFile), revisionBytes);
  fs.writeFileSync(path.join(staging, manifestFile), raw);
  return { entries, checksum: revision.version_file_md5 };
}

type Source = "persistent" | "streaming" | "copied_from_base" | "downloaded";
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
): Promise<{ source: Source; file: string }> {
  const target = within(gameData, `Persistent/${entry.path}`);
  if (await matches(entry, target)) return { source: "persistent", file: target };
  const base = within(gameData, `StreamingAssets/${entry.path}`);
  if (!fs.existsSync(target) && (await matches(entry, base))) {
    if (channel.name !== "data") return { source: "streaming", file: base };
    await stageFile(entry, target, (temp) => fs.promises.copyFile(base, temp));
    return { source: "copied_from_base", file: target };
  }
  const url = channel.directory + entry.path.split("/").map(encodeURIComponent).join("/");
  await stageFile(entry, target, (temp) =>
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
  );
  return { source: "downloaded", file: target };
}

export async function installHotUpdate(
  gameData: string,
  manifestId: string,
  channels: Channel[],
  work: string,
  jobs: number,
) {
  const scratch = fs.mkdtempSync(path.join(work, "hot-update-"));
  const staging = path.join(scratch, manifestId);
  const reports = new Map<ChannelName, Report>();
  const effective = new Map<string, { entry: VersionEntry; channel: Channel; report: Report }>();
  try {
    fs.mkdirSync(staging);
    for (const channel of channels) {
      const { entries, checksum } = await channelManifest(channel, staging);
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
        const key = entry.path.toLowerCase();
        const earlier = effective.get(key);
        if (earlier) earlier.report.files.superseded = (earlier.report.files.superseded ?? 0) + 1;
        effective.set(key, { entry, channel, report });
      }
    }
    const installed: { entry: VersionEntry; file: string }[] = [];
    await forEachFile(effective.values(), jobs, async ({ entry, channel, report }) => {
      const { source, file } = await materialize(gameData, channel, entry);
      report.files[source] = (report.files[source] ?? 0) + 1;
      if (source === "downloaded")
        report.downloaded_bytes = (report.downloaded_bytes ?? 0) + entry.bytes;
      installed.push({ entry, file });
    });
    await forEachFile(installed, jobs, ({ entry, file }) => verifyFile(entry, file));
    const versions = within(gameData, `Persistent/versions/${manifestId}`);
    fs.mkdirSync(path.dirname(versions), { recursive: true });
    if (fs.existsSync(versions)) {
      for (const name of fs.readdirSync(staging))
        if (
          !fs.readFileSync(within(versions, name)).equals(fs.readFileSync(path.join(staging, name)))
        )
          throw new Error(`Existing manifest differs: ${name}`);
    } else fs.renameSync(staging, versions);
    return { hot_update: Object.fromEntries(reports), effective_files: effective.size };
  } finally {
    fs.rmSync(scratch, { recursive: true, force: true });
  }
}
