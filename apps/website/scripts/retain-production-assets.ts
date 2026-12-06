import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { z } from "zod";

const origin = "https://loomix.fun";
const inventoryName = "production-assets.json";
const client = new URL("../dist/client/", import.meta.url);
const assetName = z.string().regex(/^[\w][\w.-]*-[\w-]+\.[a-z0-9]+$/);
const buildId = z.string().regex(/^[1-9]\d*-[1-9]\d*$/);
const inventorySchema = z.record(
  assetName,
  z.object({
    sha256: z.string().regex(/^[0-9a-f]{64}$/),
    build: buildId,
    expiresAt: z.number().int().positive().optional(),
  }),
);
type Inventory = z.infer<typeof inventorySchema>;
const week = 7 * 24 * 60 * 60 * 1000;
const deployTimeout = 20 * 60 * 1000;
const digest = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");

export function retainAssets(current: Inventory, previous: Inventory, now: number): Inventory {
  const retained = { ...current };
  for (const [name, asset] of Object.entries(previous)) {
    if (current[name]) {
      if (current[name].sha256 !== asset.sha256) throw new Error(`Conflicting asset: ${name}`);
      continue;
    }
    const expiresAt = asset.expiresAt ?? now + week + deployTimeout;
    if (expiresAt > now) retained[name] = { ...asset, expiresAt };
  }
  return retained;
}

async function fromProduction(pathname: string) {
  return fetch(new URL(pathname, origin), {
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(30_000),
  });
}

async function restore(
  clientDirectory: URL,
  build: string,
  entries: [string, Inventory[string]][],
) {
  const directory = await mkdtemp(path.join(tmpdir(), "loomix-production-"));
  try {
    let downloaded = true;
    try {
      await promisify(execFile)("gh", [
        "run",
        "download",
        build.split("-")[0],
        "--name",
        `production-assets-${build}`,
        "--dir",
        directory,
      ]);
    } catch {
      downloaded = false;
      console.warn(`Archive ${build} unavailable; verifying files from ${origin}`);
    }
    for (const [name, asset] of entries) {
      let bytes: Uint8Array;
      if (downloaded) {
        bytes = await readFile(path.join(directory, "assets", name));
      } else {
        const response = await fromProduction(`/assets/${name}`);
        if (!response.ok) throw new Error(`Cannot restore ${name}: HTTP ${response.status}`);
        bytes = new Uint8Array(await response.arrayBuffer());
      }
      if (digest(bytes) !== asset.sha256) throw new Error(`Invalid archived bytes: ${name}`);
      await writeFile(new URL(`assets/${name}`, clientDirectory), bytes, { flag: "wx" });
    }
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

export async function prepare(clientDirectory = client) {
  const build = buildId.parse(`${process.env.GITHUB_RUN_ID}-${process.env.GITHUB_RUN_ATTEMPT}`);
  const current: Inventory = {};
  for (const file of await readdir(new URL("assets/", clientDirectory), { withFileTypes: true })) {
    const name = assetName.parse(file.name);
    if (!file.isFile()) throw new Error(`Expected a regular asset: ${name}`);
    current[name] = {
      sha256: digest(await readFile(new URL(`assets/${name}`, clientDirectory))),
      build,
    };
  }
  const response = await fromProduction(`/${inventoryName}`);
  if (!response.ok && response.status !== 404)
    throw new Error(`Cannot read production asset inventory: HTTP ${response.status}`);
  const previous = response.ok ? inventorySchema.parse(await response.json()) : {};
  const retained = retainAssets(current, previous, Date.now());
  const missing = Object.entries(retained).filter(([name]) => !current[name]);
  for (const previousBuild of new Set(missing.map(([, asset]) => asset.build))) {
    await restore(
      clientDirectory,
      previousBuild,
      missing.filter(([, asset]) => asset.build === previousBuild),
    );
  }
  await writeFile(new URL(inventoryName, clientDirectory), JSON.stringify(retained));
  console.log(
    `Production assets: ${Object.keys(current).length} current, ${missing.length} retained`,
  );
}

if (import.meta.main) await prepare();
