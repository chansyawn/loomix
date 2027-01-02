import { expect, test } from "vite-plus/test";
import { withSiteHeaders } from "./response";

test("页面通过 Server-Timing 传递当前请求的 Ray ID，保留已有时序", () => {
  const request = new Request("https://loomix.fun/en/omnidex", {
    headers: { "CF-Ray": "0123456789abcdef-SIN" },
  });
  const response = new Response("page", {
    headers: { "Content-Type": "text/html", "Server-Timing": "ssr;dur=12" },
  });
  expect(withSiteHeaders(request, response).headers.get("Server-Timing")).toBe(
    'ssr;dur=12, cf-ray;desc="0123456789abcdef-SIN"',
  );
  expect(withSiteHeaders(request, Response.json({})).headers.has("Server-Timing")).toBe(false);
});

test.each(["loomix.fun", "staging.loomix.fun", "pr-42.preview.loomix.fun"])(
  "为 %s 的页面追加访问说明",
  (host) => {
    const response = new Response("page", {
      headers: { "Content-Type": "text/html; charset=utf-8", Link: "</logo.png>; rel=preload" },
    });
    const result = withSiteHeaders(new Request(`https://${host}/zh-hans`), response);
    expect(result.headers.get("Link")).toBe(
      '</logo.png>; rel=preload, </README.md>; rel="describedby"; type="text/markdown"; hreflang="en"; title="Loomix data guide for AI agents and developers: multilingual datasets, JSON Schema and download links"',
    );
    expect(result.headers.get("X-Robots-Tag")).toBe(host === "loomix.fun" ? null : "noindex");
  },
);

test.each(["pr-42", "deployment-pr-42"])("marks %s responses as noindex", async (name) => {
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(new TextEncoder().encode("preview"));
      controller.close();
    },
  });
  const headers = new Headers({ "content-type": "text/html", "x-request-id": "request-id" });
  headers.append("set-cookie", "first=one; Path=/; HttpOnly");
  headers.append("set-cookie", "second=two; Path=/; Secure");
  const response = new Response(stream, { status: 404, statusText: "Missing", headers });
  const result = withSiteHeaders(new Request(`https://${name}.preview.loomix.fun/`), response);
  expect(result.headers.has("Link")).toBe(false);
  expect(result.headers.get("x-robots-tag")).toBe("noindex");
  expect(result.headers.get("x-request-id")).toBe("request-id");
  expect(result.headers.getSetCookie()).toEqual(headers.getSetCookie());
  expect(result.status).toBe(404);
  expect(result.statusText).toBe("Missing");
  expect(await result.text()).toBe("preview");
});

test("preserves redirects", () => {
  const response = new Response(null, { status: 302, headers: { location: "/destination" } });
  const result = withSiteHeaders(new Request("https://pr-42.preview.loomix.fun/"), response);
  expect(result.status).toBe(302);
  expect(result.headers.get("location")).toBe("/destination");
  expect(result.headers.get("x-robots-tag")).toBe("noindex");
});

test.each(["loomix.fun", "assets.loomix.fun", "preview.loomix.fun"])(
  "passes through responses for %s",
  (hostname) => {
    const response = new Response("production");
    expect(withSiteHeaders(new Request(`https://${hostname}/`), response)).toBe(response);
    expect(response.headers.has("x-robots-tag")).toBe(false);
  },
);
