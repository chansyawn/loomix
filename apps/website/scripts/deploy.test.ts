import { expect, test } from "vite-plus/test";
import { websiteDeploymentConfig, verifyWebsiteDeployment } from "./deploy.ts";
import { monitoringTarget } from "./monitoring-config.ts";

// 真实 Vite 产物由 verify-deployment 校验。这里单独覆盖环境错配和构建产物越权的失败路径。
test.each([undefined, "staging"])("发布仅接受当前环境 %s 的绑定与入口", (env) => {
  const artifact = { ...websiteDeploymentConfig(env), configPath: "/build/wrangler.jsonc" };
  const verify = (change: Record<string, unknown>) =>
    verifyWebsiteDeployment({ ...artifact, ...change }, env);
  expect(() => verify({})).not.toThrow();
  expect(() => verifyWebsiteDeployment(artifact, env ? undefined : "staging")).toThrow(/目标不符/);
  for (const change of [
    { services: [] },
    { ratelimits: [] },
    { workers_dev: true },
    { routes: ["other.example.org"] },
    { build: { command: "unexpected" } },
    { unsafe: { bindings: [] } },
    { assets: { directory: "../.." } },
  ])
    expect(() => verify(change)).toThrow(/目标不符/);
});

test("正式、预发布和 PR 的监控隧道仅匹配各自的来源", () => {
  expect(monitoringTarget(false)).toEqual({
    environment: "production",
    origin: "https://loomix.fun",
  });
  expect(monitoringTarget(true)).toEqual({
    environment: "staging",
    origin: "https://staging.loomix.fun",
  });
  expect(monitoringTarget(false, 31)).toEqual({
    environment: "validation",
    origin: "https://pr-31.preview.loomix.fun",
  });
  expect(() => monitoringTarget(true, 31)).toThrow(/PR/);
});
