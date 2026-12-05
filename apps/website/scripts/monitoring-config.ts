import { execFileSync } from "node:child_process";
import path from "node:path";
import { sentryVitePlugin } from "@sentry/vite-plugin";
import { loadEnv } from "vite-plus";
import { repoRoot, websiteRoot } from "./resource-config.ts";

export function websiteMonitoring(mode: string, resourceBaseUrl: string) {
  if (mode !== "production") return null;
  const {
    SENTRY_DSN: dsn,
    SENTRY_AUTH_TOKEN: authToken,
    SENTRY_SITE_ORIGIN: origin = "https://loomix.fun",
  } = loadEnv(mode, repoRoot, "SENTRY_");
  if (!dsn) return null;
  if (!authToken) throw new Error("SENTRY_AUTH_TOKEN is required when SENTRY_DSN is set");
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
  if (new URL(origin).origin !== origin) throw new Error("Expected an exact website origin");
  const production = origin === "https://loomix.fun";
  const release = execFileSync("git", ["rev-parse", "HEAD"], {
    cwd: repoRoot,
    encoding: "utf8",
  }).trim();
  const config = {
    origin,
    dsn,
    environment: production ? "production" : "validation",
    resourceRelease: new URL(resourceBaseUrl).pathname.split("/").at(-2),
    release,
  };
  const assets = path.join(websiteRoot, "dist/client");
  const plugins = sentryVitePlugin({
    org: "chansyawn",
    project: production ? "loomix-website" : "loomix-website-validation",
    authToken,
    telemetry: false,
    errorHandler(error) {
      throw error;
    },
    release: { name: release, inject: false, setCommits: false },
    sourcemaps: {
      assets: [`${assets}/**/*.js`, `${assets}/**/*.js.map`],
      filesToDeleteAfterUpload: `${assets}/**/*.map`,
    },
  }).map((plugin) => ({
    ...plugin,
    applyToEnvironment: (environment: { name: string }) => environment.name === "client",
  }));
  return { config, plugins };
}
