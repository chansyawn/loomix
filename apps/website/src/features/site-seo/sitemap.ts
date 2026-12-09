import { canonicalUrl, type StaticRoutePath } from "./head";

export const sitemapPaths = [
  "/",
  "/catalog",
  "/furniture",
  "/plants",
  "/creatures",
  "/dress-up",
  "/dishes",
  "/miscellaneous",
  "/neighbors",
  "/starsea",
  "/vignettes",
  "/flowers",
  "/hair-dyeing",
  "/fertilizer-blend",
] as const satisfies readonly StaticRoutePath[];

const sitemapXml = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...sitemapPaths.map((path) => `  <url><loc>${canonicalUrl(path)}</loc></url>`),
  "</urlset>",
  "",
].join("\n");

export function sitemapResponse(method: string): Response {
  if (method !== "GET" && method !== "HEAD") {
    return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
  }
  return new Response(method === "GET" ? sitemapXml : null, {
    headers: { "Content-Type": "application/xml; charset=utf-8" },
  });
}
