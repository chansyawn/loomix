import { m } from "../src/paraglide/messages.js";
import { locales } from "../src/features/localization/locales.ts";
import { dataGuide, dataGuideHeader, site } from "../src/features/site-info/site.ts";
import { setTimeout as delay } from "node:timers/promises";
import { verifyPublishedSamples } from "@loomix/resources/release";
import type { PublishedResourceBinding } from "@loomix/resources/resource-address-config";
import { builtResourceBindingFile, verifyResourceBinding } from "./built-resource.ts";
import {
  requireRemoteResources,
  resolveResourceConfig,
  verifyResourceVersion,
} from "@loomix/resources/resource-config";
import { isPreviewHostname } from "../src/features/preview/domain.ts";

export async function verifyPreview(
  value: string,
  expectedBinding: PublishedResourceBinding,
  request: typeof fetch = fetch,
): Promise<void> {
  const preview = new URL(value);
  if (preview.protocol !== "https:" || preview.username || preview.password) {
    throw new Error("Preview URL must use HTTPS without credentials");
  }
  if (!isPreviewHostname(preview.hostname)) {
    throw new Error("Preview URL must use the preview.loomix.fun domain");
  }
  const negotiated = await request(new URL("/", preview), {
    headers: { Accept: "text/html", "Accept-Language": "zh-TW, en;q=0.9" },
    signal: AbortSignal.timeout(30_000),
    redirect: "manual",
    cache: "no-store",
  });
  const target = negotiated.headers.get("location");
  await negotiated.body?.cancel();
  if (
    negotiated.status !== 307 ||
    !target ||
    new URL(target, preview).href !== new URL("/zh-hant", preview).href
  )
    throw new Error(`Preview / did not negotiate zh-Hant (HTTP ${negotiated.status})`);
  const design = await request(new URL("/zh-hans/dev/design", preview), {
    headers: { Accept: "text/html" },
    signal: AbortSignal.timeout(30_000),
    redirect: "manual",
    cache: "no-store",
  });
  await design.body?.cancel();
  if (design.status !== 404)
    throw new Error(`预览环境的设计系统应返回 404，实际返回 ${design.status}`);
  const pages = locales.flatMap((locale) => {
    const pathname = `/${locale.toLowerCase()}`;
    return [
      { pathname, contentType: "text/html", locale },
      {
        pathname: `${pathname}/manifest.webmanifest`,
        contentType: "application/manifest+json",
        locale,
      },
    ];
  });
  for (const { pathname, contentType, locale } of [
    ...pages,
    { pathname: "/zh-hans/omnidex", contentType: "text/html", locale: "zh-Hans" as const },
    { pathname: "/robots.txt", contentType: "text/plain", locale: undefined },
    { pathname: dataGuide.href, contentType: dataGuide.type, locale: undefined },
    {
      pathname: "/datasets/schema.json",
      contentType: "application/schema+json",
      locale: undefined,
    },
    { pathname: "/sitemap.xml", contentType: "application/xml", locale: undefined },
    {
      pathname: "/zh-hans/sitemap.xml",
      contentType: "application/xml",
      locale: "zh-Hans" as const,
    },
    { pathname: "/logo.png", contentType: "image/png", locale: undefined },
    {
      pathname: `/${builtResourceBindingFile}`,
      contentType: "application/json",
      locale: undefined,
    },
  ]) {
    const response = await request(new URL(pathname, preview), {
      signal: AbortSignal.timeout(30_000),
      headers: { Accept: contentType },
      redirect: "error",
      cache: "no-store",
    });
    try {
      if (!response.ok) throw new Error(`Preview ${pathname} returned HTTP ${response.status}`);
      if (response.headers.get("content-type")?.split(";")[0].trim() !== contentType) {
        throw new Error(`Preview ${pathname} must return ${contentType}`);
      }
      const directives = response.headers.get("x-robots-tag")?.split(",");
      if (!directives?.some((value) => value.trim().toLowerCase() === "noindex")) {
        throw new Error(`Preview ${pathname} is missing noindex`);
      }
      const origin = `https://${site.domain}`;
      if (locale && contentType === "text/html") {
        const html = await response.text();
        if (
          !response.headers.get("link")?.includes(dataGuideHeader) ||
          !html
            .split("</head>", 1)[0]
            .match(/<link\b[^>]*>/gi)
            ?.some((tag) =>
              Object.entries(dataGuide).every(([key, value]) =>
                tag.replace(/\bhreflang=/gi, "hrefLang=").includes(` ${key}="${value}"`),
              ),
            )
        )
          throw new Error(`Preview ${pathname} 缺少访问说明链接`);
        if (!html.includes(`<html lang="${locale}"`))
          throw new Error(`Preview ${pathname} is missing lang=${locale}`);
        if (
          !html.includes(`rel="canonical" href="${origin}${pathname}"`) ||
          !html.includes(`property="og:url" content="${origin}${pathname}"`) ||
          !/<title>[^<]+<\/title>/.test(html)
        )
          throw new Error(`预览页面 ${pathname} 的标题或规范网址不正确`);
      }
      if (pathname === "/robots.txt") {
        const robots = await response.text();
        if (!robots.includes(`Sitemap: ${origin}/sitemap.xml`))
          throw new Error("robots.txt 缺少站点地图地址");
        if (!/^Content-Signal: search=yes, ai-input=yes, ai-train=yes$/m.test(robots))
          throw new Error("robots.txt 缺少开放使用声明");
      }
      if (pathname === dataGuide.href) {
        const guide = await response.text();
        if (!guide.includes("CC0 1.0") || !guide.includes(`${origin}/datasets.json`))
          throw new Error("访问说明缺少 CC0 声明或资料集索引");
      }
      if (contentType === "application/xml") {
        const xml = await response.text();
        const expected = locale
          ? [`/${locale.toLowerCase()}`]
          : locales.map((language) => `/${language.toLowerCase()}/sitemap.xml`);
        if (expected.some((path) => !xml.includes(`<loc>${origin}${path}</loc>`)))
          throw new Error(`预览站点地图 ${pathname} 缺少公开入口`);
      }
      if (locale && contentType === "application/manifest+json") {
        const manifest = await response.json();
        const name = m.site_name({}, { locale });
        if (
          manifest?.lang !== locale ||
          manifest.name !== name ||
          manifest.short_name !== name ||
          manifest.start_url !== `/${locale.toLowerCase()}`
        )
          throw new Error(`Preview ${pathname} has an invalid app manifest for ${locale}`);
      }
      if (pathname === `/${builtResourceBindingFile}`) {
        verifyResourceBinding(await response.json(), expectedBinding);
      }
    } finally {
      if (!response.bodyUsed) await response.body?.cancel();
    }
  }
  const { manifest, publishedAt } = await verifyPublishedSamples(
    expectedBinding.resourceBaseUrl,
    request,
    preview.origin,
    expectedBinding.manifestSha256,
  );
  verifyResourceVersion(expectedBinding, manifest, publishedAt);
}

export async function retryPreview(check: () => Promise<void>): Promise<void> {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      await check();
      return;
    } catch (error) {
      if (attempt === 2) throw error;
      await delay(5_000);
    }
  }
}

if (import.meta.main) {
  const url = process.argv[2];
  if (!url) throw new Error("Preview URL is required");
  const binding = requireRemoteResources(resolveResourceConfig("production"));
  await retryPreview(() => verifyPreview(url, binding));
  console.log(`Verified Preview HTTP, resource binding and CORS: ${url}`);
}
