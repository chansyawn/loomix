import fs from "node:fs";
import path from "node:path";
import { within } from "../../paths.ts";
import { withLock } from "../../workflow/lock.ts";
import { discover } from "./dispatch.ts";
import { atomicJson, pin } from "./files.ts";
import { installHotUpdate } from "./hot-update.ts";
import { installBase } from "./sophon.ts";

export async function downloadClient(run: string, sophon: string, jobs: number): Promise<string> {
  if (!Number.isSafeInteger(jobs) || jobs < 1 || jobs > 32)
    throw new Error("--jobs must be an integer from 1 to 32");
  fs.mkdirSync(run, { recursive: true });
  const lock = ".loomix-download.lock";
  return withLock(
    within(run, lock),
    async () => {
      const work = within(run, "work");
      const marker = within(run, "work/loomix-cn-download");
      const report = within(run, "download.json");
      if (fs.existsSync(report)) throw new Error(`Download already complete: ${report}`);
      if (!fs.statSync(marker, { throwIfNoEntry: false })?.isFile()) {
        if (fs.readdirSync(run).some((name) => name !== lock))
          throw new Error("Choose an empty directory or an interrupted client download");
        const staging = fs.mkdtempSync(path.join(run, ".init-"));
        try {
          fs.writeFileSync(path.join(staging, "loomix-cn-download"), "");
          fs.renameSync(staging, work);
        } finally {
          fs.rmSync(staging, { recursive: true, force: true });
        }
      }
      const base = await installBase(run, sophon, jobs);
      const game = within(run, "game");
      const gameData = within(game, "PetitPlanet_Data");
      const { version, manifestId, channels } = await discover(
        within(gameData, "sharedassets0.assets"),
      );
      if (version !== `CNRELWin${base.tag}`)
        throw new Error("GameConfig and launcher versions differ");
      pin(
        within(work, "hot-update.json"),
        channels.map((item) => [item.name, item.directory, item.manifest?.md5 ?? null]),
      );
      const result = await installHotUpdate(gameData, manifestId, channels, work, jobs);
      atomicJson(report, {
        verified_at: new Date().toISOString(),
        game,
        base,
        manifest_id: manifestId,
        ...result,
      });
      return report;
    },
    { timeout: 0 },
  );
}
