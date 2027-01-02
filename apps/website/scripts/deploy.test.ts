import { expect, test } from "vite-plus/test";
import { websiteDeploymentConfig, verifyWebsiteDeployment } from "./deploy.ts";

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
