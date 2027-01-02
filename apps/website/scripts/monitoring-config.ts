import { execFileSync } from "node:child_process";
import path from "node:path";
import { sentryVitePlugin } from "@sentry/vite-plugin";
import { readEnvironment } from "@loomix/resources/environment";
import { previewOrigin, stagingOrigin } from "../src/features/preview/domain.ts";
import { repoRoot, websiteRoot } from "@loomix/resources/resource-config";
import { stageSourceMaps } from "./stage-source-maps.ts";

export function monitoringTarget(staging: boolean, prNumber?: number) {
  if (staging) {
    if (prNumber !== undefined) throw new Error("Staging 不能使用 PR 预览配置");
    return { environment: "staging", origin: stagingOrigin };
  }
  if (prNumber !== undefined) return { environment: "validation", origin: previewOrigin(prNumber) };
  return { environment: "production", origin: "https://loomix.fun" };
}

export function websiteMonitoring(mode: string, resourceBaseUrl: string) {
  if (mode !== "production") return null;
  const actions = process.env.GITHUB_ACTIONS === "true";
  const prNumber =
    actions && process.env.PR_NUMBER !== undefined ? Number(process.env.PR_NUMBER) : undefined;
  const { environment, origin } = monitoringTarget(
    process.env.CLOUDFLARE_ENV === "staging",
    prNumber,
  );
  const env = actions ? process.env : readEnvironment();
  const dsn = environment === "production" ? env.SENTRY_DSN : env.SENTRY_PREVIEW_DSN;
  const authToken = actions ? undefined : env.SENTRY_AUTH_TOKEN;
  if (!dsn) return null;
  if (!actions && !authToken)
    throw new Error("SENTRY_AUTH_TOKEN is required for production uploads");
  const key = new URL(dsn);
  if (
    key.protocol !== "https:" ||
    !key.username ||
    key.password ||
    !/^\/\d+$/.test(key.pathname) ||
    key.hash ||
    key.search
  )
    throw new Error("Expected a public Sentry project DSN");
  const release = execFileSync("git", ["rev-parse", "HEAD"], {
    cwd: repoRoot,
    encoding: "utf8",
  }).trim();
  const config = {
    origin,
    dsn,
    environment,
    prNumber,
    resourceRelease: new URL(resourceBaseUrl).pathname.split("/").at(-2),
    release,
  };
  const assets = path.join(websiteRoot, "dist/client");
  const plugins = sentryVitePlugin({
    org: "chansyawn",
    project: environment === "production" ? "loomix-website" : "loomix-website-validation",
    authToken,
    telemetry: false,
    errorHandler(error) {
      throw error;
    },
    release: {
      name: release,
      inject: false,
      create: !actions,
      finalize: !actions,
      setCommits: false,
    },
    sourcemaps: actions
      ? { upload: false, delete: false }
      : {
          assets: [`${assets}/**/*.js`, `${assets}/**/*.js.map`],
          filesToDeleteAfterUpload: `${assets}/**/*.map`,
        },
  }).map((plugin) => ({
    ...plugin,
    applyToEnvironment: (environment: { name: string }) => environment.name === "client",
  }));
  return { config, plugins: actions ? [...plugins, stageSourceMaps()] : plugins };
}
