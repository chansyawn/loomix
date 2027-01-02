import { sentryVitePlugin } from "@sentry/vite-plugin";
import { readEnvironment } from "@loomix/resources/environment";
import { afterEach, beforeEach, expect, test, vi } from "vite-plus/test";
import { websiteMonitoring } from "./monitoring-config.ts";

vi.mock("@sentry/vite-plugin", () => ({ sentryVitePlugin: vi.fn(() => []) }));
vi.mock("@loomix/resources/environment", () => ({ readEnvironment: vi.fn() }));

const dsn = "https://public@sentry.example.org/123";
const resources = "https://assets.loomix.fun/releases/test/";

beforeEach(() => {
  vi.stubEnv("GITHUB_ACTIONS", "true");
  vi.stubEnv("SENTRY_DSN", dsn);
  vi.stubEnv("PR_NUMBER", undefined);
  vi.stubEnv("CLOUDFLARE_ENV", undefined);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

test.each([
  ["production", "https://loomix.fun"],
  ["staging", "https://staging.loomix.fun"],
  ["validation", "https://pr-31.preview.loomix.fun"],
])("%s 使用网站项目的 DSN 和独立的上报来源", (environment, origin) => {
  if (environment === "staging") vi.stubEnv("CLOUDFLARE_ENV", "staging");
  if (environment === "validation") vi.stubEnv("PR_NUMBER", "31");
  const monitoring = websiteMonitoring("production", resources);
  expect(monitoring?.config).toMatchObject({ dsn, environment, origin });
  expect(monitoring?.config.tags).toStrictEqual(
    environment === "validation"
      ? { resource_release: "test", pr_number: "31" }
      : { resource_release: "test" },
  );
  expect(sentryVitePlugin).toHaveBeenCalledWith(
    expect.objectContaining({
      project: "loomix-website",
      authToken: undefined,
      sourcemaps: { upload: false, delete: false },
      release: expect.objectContaining({ create: false, finalize: false }),
    }),
  );
  expect(readEnvironment).not.toHaveBeenCalled();
});

test.each([
  { target: "production", create: true },
  { target: "staging", create: false },
])("本地构建 $target 只在正式发布时创建并完成 release", ({ target, create }) => {
  vi.stubEnv("GITHUB_ACTIONS", undefined);
  if (target === "staging") vi.stubEnv("CLOUDFLARE_ENV", "staging");
  vi.mocked(readEnvironment).mockReturnValueOnce({
    SENTRY_DSN: dsn,
    SENTRY_AUTH_TOKEN: "test-token",
  });
  const monitoring = websiteMonitoring("production", resources);
  expect(monitoring?.config).toMatchObject({ dsn, environment: target });
  expect(JSON.stringify(monitoring?.config)).not.toContain("test-token");
  expect(sentryVitePlugin).toHaveBeenCalledWith(
    expect.objectContaining({
      project: "loomix-website",
      authToken: "test-token",
      release: expect.objectContaining({ create, finalize: create }),
    }),
  );
});

test("开发模式或未配置 DSN 时关闭上报和源码映射上传", () => {
  expect(websiteMonitoring("development", resources)).toBeNull();
  vi.stubEnv("SENTRY_DSN", "");
  expect(websiteMonitoring("production", resources)).toBeNull();
  expect(sentryVitePlugin).not.toHaveBeenCalled();
});

test("Staging 不接受 PR 预览配置", () => {
  vi.stubEnv("CLOUDFLARE_ENV", "staging");
  vi.stubEnv("PR_NUMBER", "31");
  expect(() => websiteMonitoring("production", resources)).toThrow(/PR/);
});
