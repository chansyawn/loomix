import { execFileSync } from "node:child_process";
import path from "node:path";
import { sentryVitePlugin } from "@sentry/vite-plugin";
import { loadEnv } from "vite-plus";
import { previewOrigin } from "../src/features/preview/domain.ts";
import { repoRoot, websiteRoot } from "./resource-config.ts";
import { stagePreviewSourceMaps } from "./preview-source-maps.ts";

export function websiteMonitoring(mode: string, resourceBaseUrl: string) {
  if (mode !== "production") return null;
  const { SENTRY_DSN: dsn, SENTRY_AUTH_TOKEN: authToken } = loadEnv(mode, repoRoot, "SENTRY_");
  if (!dsn) return null;
  const prNumber = process.env.PR_NUMBER === undefined ? undefined : Number(process.env.PR_NUMBER);
  const preview = prNumber !== undefined;
  const origin = preview ? previewOrigin(prNumber) : "https://loomix.fun";
  if (!preview && !authToken)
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
    environment: preview ? "validation" : "production",
    prNumber,
    resourceRelease: new URL(resourceBaseUrl).pathname.split("/").at(-2),
    release,
  };
  const assets = path.join(websiteRoot, "dist/client");
  const plugins = sentryVitePlugin({
    org: "chansyawn",
    project: preview ? "loomix-website-validation" : "loomix-website",
    authToken,
    telemetry: false,
    errorHandler(error) {
      throw error;
    },
    release: {
      name: release,
      inject: false,
      create: !preview,
      finalize: !preview,
      setCommits: false,
    },
    sourcemaps: preview
      ? { upload: false, delete: false }
      : {
          assets: [`${assets}/**/*.js`, `${assets}/**/*.js.map`],
          filesToDeleteAfterUpload: `${assets}/**/*.map`,
        },
  }).map((plugin) => ({
    ...plugin,
    applyToEnvironment: (environment: { name: string }) => environment.name === "client",
  }));
  return { config, plugins: preview ? [...plugins, stagePreviewSourceMaps()] : plugins };
}
