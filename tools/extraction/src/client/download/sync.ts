import fs from "node:fs";
import { z } from "zod";
import { clientsRoot, within } from "../../paths.ts";
import { profile } from "../../profile.ts";
import { digest } from "../../workflow/hashing.ts";
import { readJson } from "../../workflow/json.ts";
import { withLock } from "../../workflow/lock.ts";
import {
  findSnapshot,
  recentClientSnapshot,
  removeSnapshot,
  sealClientSnapshot,
  type ClientSnapshot,
} from "../snapshot.ts";
import { discover } from "./dispatch.ts";
import { atomicJson } from "../../workflow/manifest.ts";
import { installHotUpdate, prepareHotUpdate } from "./hot-update.ts";
import { configAsset, installBase, prepareBase } from "./sophon.ts";
import { installBaseFile } from "./sophon-transfer.ts";
import { previousChunkReader } from "./sophon-manifest.ts";

const syncState = z.object({
  release: z.hash("sha256"),
  snapshot: z.hash("sha256"),
  download: z
    .object({
      base: z.object({ packs: z.record(z.string(), z.object({ manifest_md5: z.hash("md5") })) }),
    })
    .optional(),
});

async function prepareRelease(work: string, last?: z.infer<typeof syncState>) {
  const base = await prepareBase(work);
  const previous = (last && findSnapshot(last.snapshot)) ?? recentClientSnapshot(base.info.tag);
  const readPrevious =
    previous && previous.id === last?.snapshot && last.download
      ? previousChunkReader(
          work,
          Object.values(last.download.base.packs).map((pack) => pack.manifest_md5),
          previous,
        )
      : undefined;
  const config = base.entries.get(configAsset.toLowerCase());
  if (!config) throw new Error(`Missing GameConfig asset: ${configAsset}`);
  const bootstrap = within(work, "bootstrap");
  const bootstrapBytes = await installBaseFile(
    config,
    bootstrap,
    within(work, "config-partials"),
    previous?.findFile(config.path),
    readPrevious,
  );
  const asset = within(bootstrap, config.path);
  const { version, manifestId, channels } = await discover(asset);
  if (version !== `CNRELWin${base.info.tag}`)
    throw new Error("GameConfig and launcher versions differ");
  const update = await prepareHotUpdate(channels);
  const release = digest({ base: base.info, manifestId, channels: update.identity });
  return { base, previous, readPrevious, asset, bootstrapBytes, manifestId, update, release };
}

export async function syncClient(jobs: number): Promise<ClientSnapshot> {
  if (!Number.isSafeInteger(jobs) || jobs < 1 || jobs > 32)
    throw new Error("--jobs must be an integer from 1 to 32");
  const work = within(clientsRoot(), ".sync");
  return withLock(within(work, "lock"), async () => {
    const stateFile = within(work, "current.json");
    const last = fs.existsSync(stateFile) ? syncState.parse(readJson(stateFile)) : undefined;
    const { base, previous, readPrevious, asset, bootstrapBytes, manifestId, update, release } =
      await prepareRelease(work, last);
    const run = within(work, "pending");
    const staging = within(clientsRoot(), ".sync-staging");
    if (last?.release === release && previous?.id === last.snapshot) {
      await previous.verify();
      removeSnapshot(staging);
      removeSnapshot(run);
      console.log("客户端清单一致，已复验并复用快照");
      return previous;
    }
    const game = within(staging, "game-client");
    const receipt = within(run, "download.json");
    const pin = within(run, "release.json");
    if (
      !fs.existsSync(pin) ||
      syncState.pick({ release: true }).parse(readJson(pin)).release !== release
    ) {
      removeSnapshot(staging);
      removeSnapshot(run);
      atomicJson(pin, { release });
    }
    if (!fs.existsSync(within(staging, "snapshot-manifest.json"))) {
      fs.mkdirSync(game, { recursive: true });
      const baseBytes = await installBase(base, game, run, asset, jobs, previous, readPrevious);
      const result = await installHotUpdate(
        within(game, profile.paths.gameRoot),
        manifestId,
        update,
        run,
        jobs,
        previous,
      );
      atomicJson(receipt, {
        base: base.info,
        base_downloaded_bytes: baseBytes + bootstrapBytes,
        manifest_id: manifestId,
        ...result,
      });
    }
    const snapshot = await sealClientSnapshot(staging, profile.paths);
    atomicJson(stateFile, { release, snapshot: snapshot.id, download: readJson(receipt) });
    removeSnapshot(staging);
    removeSnapshot(run);
    return snapshot;
  });
}
