import fs from "node:fs";
import { z } from "zod";
import { within } from "../../paths.ts";
import { runProcess } from "../../workflow/process.ts";
import { digest } from "../../workflow/hashing.ts";
import { errorMessage } from "../../workflow/errors.ts";
import { cloneFile } from "../../workflow/copy.ts";
import type { ClientSnapshot } from "../snapshot.ts";
import {
  clientLayout,
  effectiveUpdateEntries,
  parseVersionManifest,
  type VersionEntry,
} from "../versions.ts";
import { fetchBytes, platform, type Channel } from "./dispatch.ts";
import { checkBytes, matches, stageFile, validateEntry, verifyFile } from "./files.ts";
import { forEachConcurrent } from "../../workflow/concurrency.ts";
import { assertManifestHash, type ClientRelease } from "./release.ts";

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

type LockedChannel = NonNullable<ClientRelease["hotUpdate"][Channel["name"]]>;
type ChannelLocation = Pick<Channel, "name" | "revision" | "directory">;

async function channelManifest(channel: Channel | (ChannelLocation & LockedChannel)) {
  const revisionFile = `${channel.name}_revision.json`;
  const manifestFile = `${channel.name}_versions.json`;
  const revisionBytes = await fetchBytes(channel.directory + revisionFile);
  if ("revisionSha256" in channel)
    assertManifestHash(revisionBytes, channel.revisionSha256, revisionFile);
  const revisionInfo: unknown = JSON.parse(revisionBytes.toString());
  const revision = revisionSchema.parse(revisionInfo);
  if (
    revision.revision !== channel.revision ||
    ("branch" in channel && revision.branch !== channel.branch) ||
    ("suffix" in channel && revision.suffix != null && revision.suffix !== channel.suffix)
  )
    throw new Error(`Revision mismatch for ${channel.name}`);
  const raw = await fetchBytes(channel.directory + manifestFile);
  if ("versionsSha256" in channel) assertManifestHash(raw, channel.versionsSha256, manifestFile);
  checkBytes(
    raw,
    { bytes: revision.version_file_size, md5: revision.version_file_md5 },
    manifestFile,
  );
  if ("manifest" in channel && channel.manifest) checkBytes(raw, channel.manifest, manifestFile);
  const metadata = new Map([
    [revisionFile, revisionBytes],
    [manifestFile, raw],
  ]);
  if (channel.name === "res") {
    const { catalog_file_md5, catalog_file_size } = catalogSchema.parse(revisionInfo);
    const name = "res_package_catalog.json";
    const catalog = await fetchBytes(channel.directory + name);
    if ("catalogSha256" in channel) assertManifestHash(catalog, channel.catalogSha256, name);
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
  return { name: channel.name, channel, entries, metadata };
}

export async function resolveHotUpdate(channels: Channel[]) {
  const locks = await Promise.all(
    channels.map(async (channel) => {
      const { metadata } = await channelManifest(channel);
      const { name, branch, revision, directory } = channel;
      const catalog = metadata.get("res_package_catalog.json");
      return [
        name,
        {
          revision,
          directory,
          ...(name === "data" && { branch }),
          revisionSha256: digest(metadata.get(`${name}_revision.json`)!),
          versionsSha256: digest(metadata.get(`${name}_versions.json`)!),
          ...(catalog && { catalogSha256: digest(catalog) }),
        },
      ] as const;
    }),
  );
  return Object.fromEntries(locks);
}

export function loadHotUpdate(update: ClientRelease["hotUpdate"]) {
  return Promise.all(
    (["res", "data", "silence_data"] as const).flatMap((name) => {
      const channel = update[name];
      return channel ? [channelManifest({ name, ...channel })] : [];
    }),
  );
}

async function materialize(
  gameData: string,
  channel: ChannelLocation,
  entry: VersionEntry,
  scratch: string,
  previous?: ClientSnapshot,
): Promise<string> {
  const target = within(gameData, `Persistent/${entry.path}`);
  if (await matches(entry, target)) return target;
  const base = within(gameData, `StreamingAssets/${entry.path}`);
  if (!fs.existsSync(target) && (await matches(entry, base))) {
    if (channel.name === "res") return base;
    await stageFile(entry, target, (temp) => cloneFile(base, temp), scratch);
    return target;
  }
  const old = previous?.findFile(`${clientLayout.gameRoot}/Persistent/${entry.path}`);
  if (old && (await matches(entry, old))) {
    await stageFile(entry, target, (temp) => cloneFile(old, temp), scratch);
    return target;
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
  return target;
}

export async function installHotUpdate(
  gameData: string,
  manifestId: string,
  manifests: Awaited<ReturnType<typeof loadHotUpdate>>,
  work: string,
  jobs: number,
  previous?: ClientSnapshot,
): Promise<void> {
  const versions = within(gameData, `Persistent/versions/${manifestId}`);
  const effective = effectiveUpdateEntries(manifests);
  const files: { entry: VersionEntry; channel: ChannelLocation }[] = [];
  fs.mkdirSync(versions, { recursive: true });
  for (const { channel, entries, metadata } of manifests) {
    for (const [name, bytes] of metadata) fs.writeFileSync(within(versions, name), bytes);
    for (const entry of entries) {
      if (/^AudioAssets\/Windows\/(?:English\(US\)|Japanese|Korean)\//.test(entry.path)) continue;
      if (effective.get(entry.path.toLowerCase()) === entry) files.push({ entry, channel });
    }
  }
  console.log(`正在下载热更新，共 ${files.length} 个文件`);
  // 校验已写入的文件，也覆盖由基础包直接提供的资源。
  await forEachConcurrent(files, jobs, async ({ entry, channel }) => {
    try {
      const file = await materialize(gameData, channel, entry, work, previous);
      await verifyFile(entry, file);
    } catch (cause) {
      throw new Error(
        `Hot update ${channel.name} ${channel.revision}, ${entry.path}: ${errorMessage(cause)}`,
        { cause },
      );
    }
  });
}
