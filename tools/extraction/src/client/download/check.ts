import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { isDeepStrictEqual } from "node:util";
import { repoRoot, within } from "../../paths.ts";
import { digest } from "../../workflow/hashing.ts";
import { atomicJson } from "../../workflow/manifest.ts";
import { clientReleaseSchema, clientReleaseVersion, readClientRelease } from "./release.ts";

export function compareReleases(previous: unknown, current: unknown) {
  const locked = clientReleaseSchema.parse(previous);
  const candidate = clientReleaseSchema.parse(current);
  return {
    changed: !isDeepStrictEqual(locked, candidate),
    previous: clientReleaseVersion(locked),
    current: clientReleaseVersion(candidate),
    candidateSha256: digest(candidate),
  };
}

export function checkClientRelease() {
  const git = (args: string[], timeout = 3_000) =>
    execFileSync("git", args, {
      cwd: repoRoot,
      encoding: "utf8",
      timeout,
      env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
    }).trim();
  git(["fetch", "--quiet", "origin", "refs/heads/master:refs/remotes/origin/master"], 10_000);
  const base = git(["rev-parse", "refs/remotes/origin/master"]);
  const locked: unknown = JSON.parse(git(["show", `${base}:tools/extraction/client-release.json`]));
  const directory = mkdtempSync(path.join(tmpdir(), "loomix-check-"));
  try {
    const file = path.join(directory, "candidate.json");
    const cli = fileURLToPath(new URL("../../cli.ts", import.meta.url));
    execFileSync(process.execPath, [cli, "client", "resolve", "--output", file], {
      cwd: repoRoot,
      timeout: 40_000,
      stdio: ["ignore", "ignore", "inherit"],
    });
    const candidate = readClientRelease(file);
    const result = compareReleases(locked, candidate);
    if (!result.changed) return { base, ...result };
    const output = within(repoRoot, `var/scratch/client-${result.candidateSha256}.json`);
    atomicJson(output, candidate);
    return { base, ...result, output };
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}
