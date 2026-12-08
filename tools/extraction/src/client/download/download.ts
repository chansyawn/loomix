import fs from "node:fs";
import { z } from "zod";
import { clientsRoot, within } from "../../paths.ts";
import { digest } from "../../workflow/hashing.ts";
import { errorMessage } from "../../workflow/errors.ts";
import { readJson } from "../../workflow/json.ts";
import { withLock } from "../../workflow/lock.ts";
import { atomicJson } from "../../workflow/manifest.ts";
import {
  findSnapshot,
  recentClientSnapshot,
  removeSnapshot,
  sealClientSnapshot,
  type ClientSnapshot,
} from "../snapshot.ts";
import { clientLayout, clientVersionMatches } from "../versions.ts";
import { installHotUpdate, loadHotUpdate } from "./hot-update.ts";
import { clientReleaseSchema, clientReleaseVersion, type ClientRelease } from "./release.ts";
import { installBase, loadBaseFiles } from "./sophon.ts";

const snapshotRecord = z.strictObject({ id: z.hash("sha256") });

export async function downloadClient(input: ClientRelease, jobs: number): Promise<ClientSnapshot> {
  if (!Number.isSafeInteger(jobs) || jobs < 1 || jobs > 32)
    throw new Error("--jobs must be an integer from 1 to 32");
  const release = clientReleaseSchema.parse(input);
  const id = digest(release);
  const store = clientsRoot();
  const task = within(store, `.downloads/${id}`);
  // macOS 不允许将只读目录移到另一个父目录，暂存与快照必须同级。
  const staging = within(store, `.staging-${id}`);
  return withLock(within(task, "lock"), async () => {
    const record = within(task, "snapshot.json");
    const partials = within(task, "partials");
    const game = within(staging, "game-client");
    const recordedId = fs.existsSync(record)
      ? snapshotRecord.parse(readJson(record)).id
      : undefined;
    const cached = recordedId && findSnapshot(recordedId);
    if (cached) {
      removeSnapshot(staging);
      removeSnapshot(partials);
      return cached;
    }

    if (recordedId && fs.existsSync(game)) {
      const snapshot = await sealClientSnapshot(staging, clientLayout, { expected: recordedId });
      removeSnapshot(staging);
      removeSnapshot(partials);
      return snapshot;
    }
    if (recordedId) fs.rmSync(record);

    const [base, hotUpdate] = await Promise.all([
      loadBaseFiles(release.base),
      loadHotUpdate(release.hotUpdate),
    ]);
    const previous = recentClientSnapshot(release.gameVersion);
    fs.mkdirSync(game, { recursive: true });
    fs.mkdirSync(partials, { recursive: true });
    await installBase(base, release.gameVersion, game, partials, jobs, previous);
    const gameData = within(game, clientLayout.gameRoot);
    await installHotUpdate(gameData, release.manifestId, hotUpdate, partials, jobs, previous);
    if (
      !clientVersionMatches(
        gameData,
        within(game, clientLayout.clientIni),
        clientReleaseVersion(release),
      )
    )
      throw new Error(`Downloaded client does not match locked release ${release.buildId}`);

    const snapshot = await sealClientSnapshot(staging, clientLayout, {
      onPrepared: (id) => atomicJson(record, { id }),
    });
    removeSnapshot(staging);
    removeSnapshot(partials);
    return snapshot;
  }).catch((cause: unknown) => {
    throw new Error(
      `Client release ${release.gameVersion} (${release.buildId}, ${id}): ${errorMessage(cause)}`,
      { cause },
    );
  });
}
