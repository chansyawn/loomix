import { afterEach, expect, test, vi } from "vite-plus/test";
import { documentRay, monitoringSessionId } from "./browser-context";

afterEach(() => vi.unstubAllGlobals());

test("会话标识仅在当前标签页存储中复用，忽略非法值", () => {
  const storage = new Map<string, string>();
  vi.stubGlobal("sessionStorage", {
    getItem: (key: string) => storage.get(key) ?? "invalid",
    setItem: (key: string, value: string) => storage.set(key, value),
  });
  const first = monitoringSessionId();
  expect(first).toMatch(/^[\da-f-]{36}$/);
  expect(monitoringSessionId()).toBe(first);
  storage.clear();
  expect(monitoringSessionId()).not.toBe(first);
});

test("存储不可用时仍可生成当前页面的匿名标识", () => {
  vi.stubGlobal("sessionStorage", {
    getItem() {
      throw new Error("存储被禁用");
    },
  });
  expect(monitoringSessionId()).toMatch(/^[\da-f-]{36}$/);
});

test.each([
  [200, 512, "0123456789abcdef-SIN"],
  [200, 0, undefined],
  [304, 300, undefined],
  [0, 512, undefined],
])("导航状态 %i、传输 %i 字节时识别文档请求", (responseStatus, transferSize, expected) => {
  vi.stubGlobal("performance", {
    getEntriesByType: () => [
      {
        responseStatus,
        transferSize,
        serverTiming: [{ name: "cf-ray", description: "0123456789abcdef-SIN" }],
      },
    ],
  });
  expect(documentRay()).toBe(expected);
});
