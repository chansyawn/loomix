import { execFileSync } from "node:child_process";
import { devNull } from "node:os";
import path from "node:path";
import { parseArgs } from "node:util";
import { readEnvironment } from "@loomix/resources/environment";
import { repoRoot, websiteRoot } from "./resource-config.ts";

const { values } = parseArgs({ options: { "dry-run": { type: "boolean" } } });
const dryRun = values["dry-run"];
const env = { ...process.env };
for (const name of Object.keys(env)) {
  if (/^(CLOUDFLARE_|CF_|R2_|SENTRY_)/.test(name)) delete env[name];
}
if (!dryRun) {
  const config = process.env.GITHUB_ACTIONS === "true" ? process.env : readEnvironment();
  for (const name of ["CLOUDFLARE_ACCOUNT_ID", "CLOUDFLARE_API_TOKEN"]) {
    if (!config[name]) throw new Error(`部署网站缺少 ${name}`);
    env[name] = config[name];
  }
}
execFileSync(
  process.execPath,
  [
    path.join(websiteRoot, "node_modules/wrangler/bin/wrangler.js"),
    "deploy",
    "--env-file",
    devNull,
    "--config",
    "apps/website/dist/server/wrangler.json",
    ...(dryRun ? ["--dry-run"] : []),
  ],
  { cwd: repoRoot, env, stdio: "inherit" },
);
