import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import { assertIdentity, clientsRoot, within } from "../paths.ts";
import { digest, filesWithin, inventory } from "../workflow/hashing.ts";
import type { FileHash, ResourceChecksum } from "../workflow/hashing.ts";
import { atomicJson } from "../workflow/manifest.ts";
import { withLock } from "@loomix/resources/lock";
import { copyTree } from "../workflow/copy.ts";
import { errorCode, errorMessage } from "../workflow/errors.ts";
import { clientVersionLabel, clientVersionMatches, clientVersionLabelPattern } from "./versions.ts";
import type { ClientLayout, ClientVersion } from "./versions.ts";

export interface ClientSnapshot {
  readonly id: string;
  readonly directory: string;
  readonly files: readonly FileHash[];
  readonly resolvePath: (relative: string) => string;
  readonly findFile: (relative: string) => string | undefined;
  fileState(): string;
  verify(md5Files?: ReadonlySet<string>): Promise<ReadonlyMap<string, ResourceChecksum>>;
}

export interface SnapshotCheckpoint {
  readonly id: string;
  readonly directory: string;
  readonly state: string;
}

export async function checkpointSnapshot(
  snapshot: ClientSnapshot,
  verify: () => Promise<unknown> = () => snapshot.verify(),
): Promise<SnapshotCheckpoint> {
  const state = snapshot.fileState();
  await verify();
  if (snapshot.fileState() !== state)
    throw new Error(`Client snapshot changed during verification: ${snapshot.directory}`);
  return { id: snapshot.id, directory: snapshot.directory, state };
}

export async function verifySnapshot(
  snapshot: ClientSnapshot,
  checkpoint?: SnapshotCheckpoint,
): Promise<SnapshotCheckpoint> {
  if (
    checkpoint?.id === snapshot.id &&
    checkpoint.directory === snapshot.directory &&
    checkpoint.state === snapshot.fileState()
  )
    return checkpoint;
  return checkpointSnapshot(snapshot);
}

type SnapshotProfile = ClientVersion & { paths: ClientLayout };
const prefixLength = 12;
const directoryPattern = new RegExp(`^${clientVersionLabelPattern}--([a-f0-9]{${prefixLength}})$`);

const snapshotManifestSchema = z.object({
  schemaVersion: z.literal(1),
  id: z.string().regex(/^[a-f0-9]{64}$/),
  files: z.array(
    z.object({
      path: z.string(),
      sha256: z.string().regex(/^[a-f0-9]{64}$/),
      bytes: z.number().int().nonnegative(),
    }),
  ),
});

function snapshotNames(): string[] {
  try {
    return fs
      .readdirSync(clientsRoot())
      .filter((name) => directoryPattern.test(name))
      .sort();
  } catch (error) {
    if (errorCode(error) === "ENOENT") return [];
    throw error;
  }
}

function contentRoot(directory: string): string {
  const root = within(directory, "game-client");
  if (!fs.lstatSync(root).isDirectory()) throw new Error(`Invalid client snapshot root: ${root}`);
  return root;
}

function readSnapshot(name: string): ClientSnapshot {
  const store = clientsRoot();
  const directory = within(store, name);
  const manifestFile = within(directory, "snapshot-manifest.json");
  const manifest = snapshotManifestSchema.parse(JSON.parse(fs.readFileSync(manifestFile, "utf8")));
  if (
    !name.endsWith(`--${manifest.id.slice(0, prefixLength)}`) ||
    digest(manifest.files) !== manifest.id
  )
    throw new Error(`Client snapshot manifest is invalid: ${manifestFile}`);
  contentRoot(directory);
  const root = () => within(store, `${name}/game-client`);
  const paths = new Map(manifest.files.map((file) => [file.path.toLowerCase(), file.path]));
  return {
    id: manifest.id,
    directory,
    files: manifest.files,
    resolvePath: (relative) => within(root(), relative),
    findFile(relative) {
      const file = paths.get(relative.toLowerCase());
      return file === undefined ? undefined : within(root(), file);
    },
    fileState() {
      const directory = root();
      return digest(
        filesWithin(directory).map((file) => {
          const { dev, ino, mode, size, mtimeNs, ctimeNs } = fs.lstatSync(
            path.join(directory, file),
            { bigint: true },
          );
          // 保留纳秒精度，以发现尺寸相同、mtime 被恢复的改写。
          return [file, `${dev}:${ino}:${mode}:${size}:${mtimeNs}:${ctimeNs}`];
        }),
      );
    },
    async verify(md5Files) {
      const results = new Map<string, ResourceChecksum>();
      const checksums = md5Files && { files: md5Files, results };
      if (digest(await inventory(root(), undefined, checksums)) !== manifest.id)
        throw new Error(`Client snapshot inventory changed: ${manifest.id} (${directory})`);
      return results;
    },
  };
}

function makeSnapshotReadOnly(root: string): void {
  const directories: string[] = [];
  const visit = (directory: string) => {
    directories.push(directory);
    for (const name of fs.readdirSync(directory)) {
      const file = path.join(directory, name);
      if (fs.lstatSync(file).isDirectory()) visit(file);
      else fs.chmodSync(file, 0o444);
    }
  };
  visit(path.join(root, "game-client"));
  fs.chmodSync(path.join(root, "snapshot-manifest.json"), 0o444);
  for (const directory of directories.reverse()) fs.chmodSync(directory, 0o555);
  fs.chmodSync(root, 0o555);
}

export function removeSnapshot(root: string): void {
  if (!fs.existsSync(root)) return;
  const makeWritable = (directory: string) => {
    fs.chmodSync(directory, 0o755);
    for (const name of fs.readdirSync(directory)) {
      const file = path.join(directory, name);
      if (fs.lstatSync(file).isDirectory()) makeWritable(file);
    }
  };
  makeWritable(root);
  fs.rmSync(root, { recursive: true, force: true });
}

function describe(snapshots: readonly ClientSnapshot[]): string {
  return snapshots.map(({ id, directory }) => `${id} ${directory}`).join("\n");
}

export function findSnapshot(id: string): ClientSnapshot | undefined {
  const matches: ClientSnapshot[] = [];
  const diagnostics: string[] = [];
  const suffix = `--${id.slice(0, prefixLength)}`;
  for (const name of snapshotNames()) {
    if (!name.endsWith(suffix)) continue;
    try {
      const snapshot = readSnapshot(name);
      if (snapshot.id === id) matches.push(snapshot);
    } catch (error) {
      diagnostics.push(`${name}: ${errorMessage(error)}`);
    }
  }
  if (matches.length > 1) throw new Error(`Duplicate client snapshot ID:\n${describe(matches)}`);
  if (!matches.length && diagnostics.length)
    throw new Error(`Cannot open client snapshot ${id}:\n${diagnostics.join("\n")}`);
  return matches[0];
}

export function openClientSnapshot(id: string): ClientSnapshot {
  assertIdentity(id, "client snapshot");
  const snapshot = findSnapshot(id);
  if (!snapshot) throw new Error(`Missing client snapshot: ${id}`);
  return snapshot;
}

export function recentClientSnapshot(version: string): ClientSnapshot | undefined {
  const candidates = snapshotNames().map((name) => ({
    name,
    sameVersion: name.startsWith(`${version}-`),
    modified: fs.statSync(within(clientsRoot(), name)).mtimeMs,
  }));
  candidates.sort(
    (left, right) =>
      Number(right.sameVersion) - Number(left.sameVersion) || right.modified - left.modified,
  );
  return candidates[0] && readSnapshot(candidates[0].name);
}

export function resolveClientSnapshot(
  profile: SnapshotProfile,
  id?: string,
): { snapshot: ClientSnapshot; diagnostics: string[] } {
  const expected = `${profile.gameVersion}, ${profile.branch}, data ${profile.dataRevision}, resources ${profile.resourceRevision}, manifest ${profile.manifestId}`;
  const matchesProfile = (resolvePath: ClientSnapshot["resolvePath"]) =>
    clientVersionMatches(
      resolvePath(profile.paths.gameRoot),
      resolvePath(profile.paths.clientIni),
      profile,
    );
  if (id !== undefined) {
    const snapshot = openClientSnapshot(id);
    if (!matchesProfile(snapshot.resolvePath))
      throw new Error(`Client snapshot ${id} does not match the verified profile (${expected})`);
    return { snapshot, diagnostics: [] };
  }

  const matches: ClientSnapshot[] = [];
  const diagnostics: string[] = [];
  for (const name of snapshotNames()) {
    try {
      const root = contentRoot(within(clientsRoot(), name));
      if (matchesProfile((relative) => within(root, relative))) matches.push(readSnapshot(name));
    } catch (error) {
      diagnostics.push(`${name}: ${errorMessage(error)}`);
    }
  }
  if (matches.length === 1) return { snapshot: matches[0], diagnostics };
  const details = diagnostics.length ? `\n${diagnostics.join("\n")}` : "";
  if (matches.length === 0) {
    throw new Error(
      `No client snapshot matches the verified profile (${expected}). Run client download or client import --source PATH.${details}`,
    );
  }
  if (new Set(matches.map((snapshot) => snapshot.id)).size !== matches.length)
    throw new Error(`Duplicate client snapshot ID:\n${describe(matches)}${details}`);
  throw new Error(
    `Multiple matching client snapshots; use --snapshot ID:\n${describe(matches)}${details}`,
  );
}

export async function importClient(source: string, layout: ClientLayout): Promise<ClientSnapshot> {
  if (fs.lstatSync(source).isSymbolicLink()) throw new Error(`Refusing symbolic link: ${source}`);
  const input = fs.realpathSync(source);
  clientVersionLabel(input, layout);
  const store = within(path.dirname(clientsRoot()), "clients");
  fs.mkdirSync(path.dirname(store), { recursive: true });
  const shared = path.join(fs.realpathSync(path.dirname(store)), path.basename(store));
  const relative = path.relative(input, shared);
  if (
    relative === "" ||
    (!path.isAbsolute(relative) && relative !== ".." && !relative.startsWith(`..${path.sep}`))
  )
    throw new Error(`Client source contains the snapshot store: ${input}`);
  fs.mkdirSync(store, { recursive: true });
  const expected = digest(await inventory(input));
  const existing = findSnapshot(expected);
  if (existing) {
    await existing.verify();
    return existing;
  }
  const staging = fs.mkdtempSync(within(store, ".import-"));
  try {
    copyTree(input, path.join(staging, "game-client"));
    return await sealClientSnapshot(staging, layout, { expected });
  } finally {
    removeSnapshot(staging);
  }
}

export async function sealClientSnapshot(
  staging: string,
  layout: ClientLayout,
  { expected, onPrepared }: { expected?: string; onPrepared?: (id: string) => void } = {},
): Promise<ClientSnapshot> {
  const root = contentRoot(staging);
  const files = await inventory(root);
  const id = digest(files);
  if (expected !== undefined && id !== expected)
    throw new Error("Client bytes changed before sealing snapshot");
  const prefix = id.slice(0, prefixLength);
  return withLock(within(clientsRoot(), `${prefix}.lock`), async () => {
    const existing = findSnapshot(id);
    if (existing) {
      await existing.verify();
      onPrepared?.(id);
      return existing;
    }

    const name = `${clientVersionLabel(root, layout)}--${prefix}`;
    const destination = within(clientsRoot(), name);
    if (fs.existsSync(destination))
      throw new Error(
        `Client snapshot directory collision: ${destination} (${readSnapshot(name).id}, ${id})`,
      );
    onPrepared?.(id);
    const manifest = path.join(staging, "snapshot-manifest.json");
    if (!fs.existsSync(manifest))
      atomicJson(manifest, {
        schemaVersion: 1,
        id,
        files,
      });
    else {
      const saved = snapshotManifestSchema.parse(JSON.parse(fs.readFileSync(manifest, "utf8")));
      if (saved.id !== id || digest(saved.files) !== id)
        throw new Error(`Interrupted snapshot changed: ${staging}`);
    }
    makeSnapshotReadOnly(staging);
    fs.renameSync(staging, destination);
    return readSnapshot(name);
  });
}
