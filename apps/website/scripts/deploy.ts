import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { devNull } from "node:os";
import path from "node:path";
import { isDeepStrictEqual, parseArgs } from "node:util";
import { unstable_readConfig } from "wrangler";
import { readEnvironment } from "@loomix/resources/environment";
import { repoRoot, websiteRoot } from "@loomix/resources/resource-config";

// Vite 已展开命名环境。仅允许构建入口、模块和静态目录的转换，其他绑定与权限以发布工作区为准。
export function websiteDeploymentConfig(target?: string) {
  if (target && target !== "staging") throw new Error("未知的网站发布环境");
  const source = unstable_readConfig({
    config: path.join(websiteRoot, "wrangler.jsonc"),
    env: target,
  });
  return JSON.parse(
    JSON.stringify({
      ...source,
      main: "index.js",
      no_bundle: true,
      assets: { ...source.assets, directory: "../client" },
      rules: [{ type: "ESModule", globs: ["**/*.js", "**/*.mjs"] }],
      upload_source_maps: true,
      build: undefined,
      define: undefined,
      unsafe: undefined,
    }),
  ) as Record<string, unknown>;
}

export function verifyWebsiteDeployment(built: Record<string, unknown>, target?: string) {
  const expected = websiteDeploymentConfig(target);
  for (const key of new Set([...Object.keys(expected), ...Object.keys(built)])) {
    // 构建与发布在不同的工作目录，绝对路径不参与比较。
    if (key === "configPath" || key === "userConfigPath") continue;
    if (!isDeepStrictEqual(built[key], expected[key]))
      throw new Error("网站构建与发布目标不符：" + key);
  }
}

if (import.meta.main) {
  const { values } = parseArgs({ options: { "dry-run": { type: "boolean" } } });
  const dryRun = values["dry-run"];
  const target = process.env.CLOUDFLARE_ENV || undefined;
  const file = path.join(websiteRoot, "dist/server/wrangler.json");
  const built = JSON.parse(readFileSync(file, "utf8")) as Record<string, unknown>;
  verifyWebsiteDeployment(built, target);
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
      file,
      ...(dryRun ? ["--dry-run"] : []),
    ],
    { cwd: repoRoot, env, stdio: "inherit" },
  );
}
