import path from "node:path";
import { sentryVitePlugin } from "@sentry/vite-plugin";
import { loadEnv } from "vite-plus";
import { repoRoot, websiteRoot } from "./resource-config.ts";

export function websiteMonitoring(mode: string, resourceBaseUrl: string) {
  const env = loadEnv(mode, repoRoot, "SENTRY_");
  if (env.SENTRY_ENABLED !== "true" || mode !== "production") return null;
  const { SENTRY_DSN: dsn, SENTRY_RELEASE: release, SENTRY_AUTH_TOKEN: authToken } = env;
  if (!dsn || !release || !authToken || !env.SENTRY_ORG || !env.SENTRY_PROJECT)
    throw new Error("Missing Sentry DSN, release, organization, project or upload token");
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
  const origin = env.SENTRY_SITE_ORIGIN || "https://loomix.fun";
  if (new URL(origin).origin !== origin) throw new Error("Expected an exact website origin");
  const config = {
    origin,
    dsn,
    environment: origin === "https://loomix.fun" ? "production" : "validation",
    resourceRelease: new URL(resourceBaseUrl).pathname.split("/").at(-2),
    release,
  };
  const assets = path.join(websiteRoot, "dist/client");
  const plugins = sentryVitePlugin({
    org: env.SENTRY_ORG,
    project: env.SENTRY_PROJECT,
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
