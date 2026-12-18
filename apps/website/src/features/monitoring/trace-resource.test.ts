import { afterEach, beforeEach, expect, test, vi } from "vite-plus/test";
import { markResourcePhase, resourceFailure, resourceFailureGroup } from "./trace-resource";
import { readResourceJson } from "../resources/read-json";

vi.mock(import("./trace-resource"), async (importOriginal) => {
  const original = await importOriginal();
  return { ...original, traceResource: original.traceBrowserResource };
});
vi.mock("@sentry/tanstackstart-react", () => ({
  getActiveSpan: () => undefined,
  isEnabled: () => true,
  startNewTrace: (report: () => void) => report(),
  startInactiveSpan: () => ({ setStatus: vi.fn(), end: vi.fn() }),
}));

beforeEach(() => {
  vi.stubGlobal("navigator", { onLine: true });
  vi.stubGlobal("document", { visibilityState: "visible" });
});
afterEach(() => vi.unstubAllGlobals());

const resource = {
  kind: "omnidex/index",
  path: "en/omnidex/index.json",
  decode: (value: unknown) => value,
  httpError: (status: number) => new Error(String(status)),
};

test("并发失败按原异常分别保存上下文，水合标记不会被路由覆盖", async () => {
  const offline = new TypeError("Failed to fetch");
  const [json, network] = await Promise.allSettled([
    readResourceJson(
      resource,
      async () =>
        new Response("{", {
          headers: { "CF-Ray": "0123456789abcdef-SIN", "Content-Type": "application/json" },
        }),
    ),
    readResourceJson(resource, async () => {
      throw offline;
    }),
  ]);
  if (json.status !== "rejected" || network.status !== "rejected") throw new Error("应加载失败");
  expect(json.reason).toBeInstanceOf(SyntaxError);
  markResourcePhase(json.reason, "hydration");
  markResourcePhase(json.reason, "navigation");
  expect(resourceFailure(json.reason)).toMatchObject({
    "resource.kind": resource.kind,
    "resource.phase": "hydration",
    "resource.failed_stage": "json",
    "resource.body_bytes": 1,
    "http.status_code": 200,
    "http.content_type": "application/json",
    "cloudflare.response_ray": "0123456789abcdef-SIN",
    "network.online": true,
    "document.visibility_state": "visible",
  });
  expect(network.reason).toBe(offline);
  expect(resourceFailure(offline)?.["resource.failed_stage"]).toBe("fetch");
  expect(resourceFailure(offline)?.["http.status_code"]).toBeUndefined();
  expect(resourceFailureGroup(offline)).toBe("fetch");
  expect(resourceFailureGroup(json.reason)).toBeUndefined();
  expect(resourceFailureGroup(new TypeError("Failed to fetch"))).toBeUndefined();
  expect(resourceFailure(new Error())).toBeUndefined();
});

test("HTTP 错误保留响应信息，数据校验错误与 JSON 解析分开", async () => {
  const http = new TypeError("503");
  const invalid = new TypeError("结构错误");
  await expect(
    readResourceJson(
      { ...resource, httpError: () => http },
      async () => new Response(null, { status: 503 }),
    ),
  ).rejects.toBe(http);
  expect(resourceFailure(http)?.["http.status_code"]).toBe(503);
  expect(resourceFailureGroup(http)).toBeUndefined();
  await expect(
    readResourceJson(
      {
        ...resource,
        decode: () => {
          throw invalid;
        },
      },
      async () => Response.json({}),
    ),
  ).rejects.toBe(invalid);
  expect(resourceFailure(invalid)?.["resource.failed_stage"]).toBe("parse");
  expect(resourceFailureGroup(invalid)).toBeUndefined();
});

test("正文读取中断与空 JSON 分别分组", async () => {
  const interrupted = new TypeError("Load failed");
  const response = new Response("{}");
  vi.spyOn(response, "arrayBuffer").mockRejectedValue(interrupted);
  await expect(readResourceJson(resource, async () => response)).rejects.toBe(interrupted);
  expect(resourceFailureGroup(interrupted)).toBe("body");

  const [empty] = await Promise.allSettled([
    readResourceJson(resource, async () => new Response("")),
  ]);
  if (empty.status !== "rejected") throw new Error("空正文应解析失败");
  expect(resourceFailureGroup(empty.reason)).toBe("empty-json");
});
