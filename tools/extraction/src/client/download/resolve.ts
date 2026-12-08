import fs from "node:fs";
import { clientsRoot, within } from "../../paths.ts";
import { recentClientSnapshot } from "../snapshot.ts";
import { discover } from "./dispatch.ts";
import { resolveHotUpdate } from "./hot-update.ts";
import { clientReleaseSchema, type ClientRelease } from "./release.ts";
import { resolveBase } from "./sophon.ts";
import { installBaseFile } from "./sophon-transfer.ts";

export async function resolveClientRelease(): Promise<ClientRelease> {
  const { base, gameVersion, buildId, config } = await resolveBase();
  const store = clientsRoot();
  fs.mkdirSync(store, { recursive: true });
  const work = fs.mkdtempSync(within(store, ".resolve-"));
  try {
    const game = within(work, "game");
    const previous = recentClientSnapshot(gameVersion);
    await installBaseFile(config, game, within(work, "partials"), previous?.findFile(config.path));
    const { version, manifestId, channels } = await discover(within(game, config.path));
    if (version !== `CNRELWin${gameVersion}`)
      throw new Error("GameConfig and launcher versions differ");
    const hotUpdate = await resolveHotUpdate(channels);
    return clientReleaseSchema.parse({
      schemaVersion: 2,
      gameVersion,
      buildId,
      manifestId,
      base,
      hotUpdate,
    });
  } finally {
    fs.rmSync(work, { recursive: true, force: true });
  }
}
