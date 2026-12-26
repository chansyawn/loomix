import { appManifestLocale } from "../src/features/install-app/manifest.ts";
import { dataGuide, dataGuideHeader } from "../src/features/site-info/site.ts";
import { locales } from "../src/features/localization/locales.ts";
import { appManifestResponse } from "../src/features/install-app/manifest-response.ts";
import {
  omnidexShardStarts,
  websiteViewLocales,
  WEBSITE_RESOURCE_FORMAT_VERSION,
} from "@loomix/schema/website-resources";
import { expect, test, vi } from "vite-plus/test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { validateWebsiteResources } from "@loomix/resources/website-resources";
import { writeFixture } from "../../../tools/resources/tests/fixture.ts";
import { verifyPreview, retryPreview } from "./verify-preview.ts";

vi.mock("node:timers/promises", () => ({ setTimeout: vi.fn().mockResolvedValue(undefined) }));

const views = {
  formatVersion: WEBSITE_RESOURCE_FORMAT_VERSION,
  locale: "zh-CN",
  gameVersion: "test",
  dataRevision: 1,
  resourceRevision: 1,
  omnidexShardStarts: omnidexShardStarts([]),
} as const;

const resourceBaseUrl = "https://assets.example.com/releases/current/";
const binding = { resourceBaseUrl, manifestSha256: "a".repeat(64), ...views };
const previewOrigin = "https://pr-42.preview.loomix.fun";

function previewResponse(pathname: string, onlineBinding = binding): Response {
  const headers = { "x-robots-tag": "noindex" };
  const appLocale = appManifestLocale(pathname);
  if (appLocale) {
    const response = appManifestResponse("GET", appLocale);
    response.headers.set("x-robots-tag", "noindex");
    return response;
  }
  if (pathname === "/resource-binding.json") return Response.json(onlineBinding, { headers });
  if (pathname === "/robots.txt")
    return new Response(
      "Content-Signal: search=yes, ai-input=yes, ai-train=yes\nSitemap: https://loomix.fun/sitemap.xml",
      { headers },
    );
  if (pathname === "/datasets/schema.json")
    return new Response("{}", {
      headers: { ...headers, "content-type": "application/schema+json" },
    });
  if (pathname === "/README.md")
    return new Response("CC0 1.0 https://loomix.fun/datasets.json", {
      headers: { ...headers, "content-type": "text/markdown" },
    });
  if (pathname.endsWith("/sitemap.xml")) {
    const paths =
      pathname === "/sitemap.xml"
        ? locales.map((locale) => `/${locale.toLowerCase()}/sitemap.xml`)
        : ["/zh-hans"];
    return new Response(paths.map((path) => `<loc>https://loomix.fun${path}</loc>`).join(""), {
      headers: { ...headers, "content-type": "application/xml" },
    });
  }
  if (pathname === "/")
    return new Response(null, { status: 307, headers: { location: "/zh-hant" } });
  if (pathname === "/zh-hans/dev/design") return new Response(null, { status: 404 });
  const locale = locales.find((language) => pathname.split("/")[1] === language.toLowerCase());
  return new Response(
    locale
      ? `<html lang="${locale}"><title>首页</title><link rel="canonical" href="https://loomix.fun${pathname}"><link rel="describedby" href="/README.md" type="text/markdown" hreflang="en" title="${dataGuide.title}"><meta property="og:url" content="https://loomix.fun${pathname}"></html>`
      : null,
    {
      headers: {
        ...headers,
        "content-type": locale ? "text/html" : "image/png",
        ...(locale && { link: dataGuideHeader }),
      },
    },
  );
}

test.each(["http://example.com", "https://user@example.com"])(
  "rejects an invalid Preview URL before requesting it: %s",
  async (url) => {
    const request = vi.fn<typeof fetch>();
    await expect(verifyPreview(url, binding, request)).rejects.toThrow("HTTPS without credentials");
    expect(request).not.toHaveBeenCalled();
  },
);

test.each([200, 302, 500])("设计系统路由返回 %i 时拒绝预览", async (status) => {
  const request = vi.fn<typeof fetch>(async (input) => {
    const url = new URL(input instanceof Request ? input.url : input);
    return url.pathname === "/zh-hans/dev/design"
      ? new Response(null, { status })
      : previewResponse(url.pathname);
  });
  await expect(verifyPreview(previewOrigin, binding, request)).rejects.toThrow(
    "设计系统应返回 404",
  );
});

test.each([
  "/zh-hans",
  "/zh-hans/omnidex",
  "/logo.png",
  "/robots.txt",
  "/README.md",
  "/datasets/schema.json",
  "/sitemap.xml",
  "/zh-hans/sitemap.xml",
])("rejects an unavailable Preview endpoint %s", async (pathname) => {
  const request = vi.fn<typeof fetch>().mockImplementation(async (input) => {
    const url = new URL(input instanceof Request ? input.url : input);
    return url.pathname === pathname
      ? new Response(null, { status: 503 })
      : previewResponse(url.pathname);
  });
  await expect(verifyPreview(previewOrigin, binding, request)).rejects.toThrow(
    `Preview ${pathname} returned HTTP 503`,
  );
});

test.each([{ lang: "en" }, { name: "wrong" }, { short_name: "wrong" }, { start_url: "/" }])(
  "拒绝日语应用清单中的错误字段 %j",
  async (patch) => {
    const request: typeof fetch = async (input) => {
      const path = new URL(input instanceof Request ? input.url : input).pathname;
      const response = previewResponse(path);
      if (path !== "/ja/manifest.webmanifest") return response;
      return Response.json({ ...(await response.json()), ...patch }, { headers: response.headers });
    };
    await expect(verifyPreview(previewOrigin, binding, request)).rejects.toThrow(
      "invalid app manifest for ja",
    );
  },
);

test("响应头正确但 HTML 指向错误大小写的 README 时拒绝预览", async () => {
  const request: typeof fetch = async (input) => {
    const { pathname } = new URL(input instanceof Request ? input.url : input);
    const response = previewResponse(pathname);
    if (pathname !== "/zh-hans") return response;
    return new Response((await response.text()).replace("/README.md", "/readme.md"), response);
  };
  await expect(verifyPreview(previewOrigin, binding, request)).rejects.toThrow("缺少访问说明链接");
});

test("rejects HTML fallback responses for a static asset", async () => {
  const request = vi.fn<typeof fetch>().mockImplementation(async (input) => {
    const url = new URL(input instanceof Request ? input.url : input);
    return url.pathname === "/logo.png"
      ? new Response("fallback", {
          headers: { "content-type": "text/html", "x-robots-tag": "noindex" },
        })
      : previewResponse(url.pathname);
  });
  await expect(verifyPreview(previewOrigin, binding, request)).rejects.toThrow(
    "Preview /logo.png must return image/png",
  );
});

test.each(["/zh-hans", "/logo.png"])("requires noindex on %s", async (pathname) => {
  const request = vi.fn<typeof fetch>().mockImplementation(async (input) => {
    const url = new URL(input instanceof Request ? input.url : input);
    const response = previewResponse(url.pathname);
    if (url.pathname === pathname) response.headers.delete("x-robots-tag");
    return response;
  });
  await expect(verifyPreview(previewOrigin, binding, request)).rejects.toThrow(
    `Preview ${pathname} is missing noindex`,
  );
});

test("rejects other domains before requesting them", async () => {
  const request = vi.fn<typeof fetch>();
  await expect(verifyPreview("https://loomix.fun", binding, request)).rejects.toThrow(
    "preview.loomix.fun domain",
  );
  expect(request).not.toHaveBeenCalled();
});

test.each([
  { resourceBaseUrl: "https://assets.example.com/releases/stale/" },
  { manifestSha256: "b".repeat(64) },
])("预览实际提供的资源绑定不匹配时拒绝部署结果 %j", async (patch) => {
  const request = vi.fn<typeof fetch>(async (input) => {
    const url = new URL(input instanceof Request ? input.url : input);
    expect(url.origin).toBe(previewOrigin);
    return previewResponse(url.pathname, { ...binding, ...patch });
  });
  await expect(verifyPreview(previewOrigin, binding, request)).rejects.toThrow("资源绑定不符");
  expect(request.mock.lastCall?.[0]).toEqual(new URL("/resource-binding.json", previewOrigin));
});

test("空详情和空图片的预览包以预览来源抽查各语言索引与列表", async () => {
  const directory = await mkdtemp(path.join(tmpdir(), "loomix-preview-resources-"));
  try {
    await writeFixture(directory, 0);
    const release = await validateWebsiteResources(directory);
    const expected = { ...binding, manifestSha256: release.manifestSha256 };
    const documents = new Map(release.documents.map(({ key, bytes }) => [key, bytes]));
    const marker = {
      release: "current",
      manifestSha256: release.manifestSha256,
      storageLayout: "shared-media-v1",
    } as const;
    const request = vi.fn<typeof fetch>(async (input, init) => {
      const url = new URL(input instanceof Request ? input.url : input);
      if (url.origin === previewOrigin) return previewResponse(url.pathname, expected);
      expect(new Headers(init?.headers).get("Origin")).toBe(previewOrigin);
      const headers = { "access-control-allow-origin": previewOrigin };
      const filename = url.pathname.slice("/releases/current/".length);
      if (filename === "_complete.json") {
        return Response.json(marker, { headers: { ...headers, "cache-control": "no-store" } });
      }
      const bytes = documents.get(filename);
      return bytes
        ? new Response(new Uint8Array(bytes), { headers })
        : new Response(null, { status: 404 });
    });
    await expect(verifyPreview(previewOrigin, expected, request)).resolves.toBeUndefined();
    expect(
      request.mock.calls
        .map(([input]) => new URL(input instanceof Request ? input.url : input).pathname)
        .sort(),
    ).toEqual(
      [
        "/",
        "/logo.png",
        "/robots.txt",
        "/README.md",
        "/datasets/schema.json",
        "/sitemap.xml",
        "/zh-hans/sitemap.xml",
        "/zh-hans/omnidex",
        "/zh-hans/dev/design",
        ...locales.flatMap((locale) => [
          `/${locale.toLowerCase()}`,
          `/${locale.toLowerCase()}/manifest.webmanifest`,
        ]),
        "/resource-binding.json",
        "/releases/current/_complete.json",
        "/releases/current/resource-manifest.json",
        ...websiteViewLocales.flatMap((locale) => [
          `/releases/current/${locale}/plants/items.json`,
          `/releases/current/${locale}/search-index.json`,
        ]),
        "/releases/current/image-inventory.json",
        "/releases/current/video-inventory.json",
      ].sort(),
    );
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("retries a temporary failure and returns after recovery", async () => {
  const check = vi
    .fn<() => Promise<void>>()
    .mockRejectedValueOnce(new Error("temporary failure"))
    .mockResolvedValue(undefined);
  await retryPreview(check);
  expect(check).toHaveBeenCalledTimes(2);
});

test("reports a persistent failure after three attempts", async () => {
  const check = vi.fn<() => Promise<void>>().mockRejectedValue(new Error("persistent failure"));
  await expect(retryPreview(check)).rejects.toThrow("persistent failure");
  expect(check).toHaveBeenCalledTimes(3);
});
