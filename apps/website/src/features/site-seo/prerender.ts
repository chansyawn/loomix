import { localePrefix, locales, type Locale } from "../localization/locales.ts";
import { shopIdFromPath, type ShopPath } from "../shops/location.ts";
import type { pages } from "./pages.ts";

const entries = [
  "/omnidex",
  "/furniture",
  "/plants",
  "/creatures",
  "/clothing",
  "/dishes",
  "/miscellaneous",
  "/construction",
  "/neighbors",
  "/starsea",
  "/vignettes",
  "/flowers",
  "/hair-dyeing",
  "/fertilizer",
] satisfies (keyof typeof pages)[];

const prefixes = new Set(locales.map(localePrefix));
const staticPaths = new Set<string>(entries);
const trackingParams = new Set([
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_term",
  "utm_content",
  "utm_id",
  "gclid",
  "fbclid",
]);
const outputPath = (path: string) => `/_prerender${path}.html`;

export function prerenderPages({ locale, shopPaths }: { locale: Locale; shopPaths: ShopPath[] }) {
  return [...entries, ...shopPaths].map((entry) => {
    const path = `${localePrefix(locale)}${entry}`;
    return { path, prerender: { outputPath: outputPath(path) } };
  });
}

export function prerenderFile(method: string, url: URL) {
  if ((method !== "GET" && method !== "HEAD") || url.pathname.endsWith("/")) return;
  for (const [key, value] of url.searchParams) {
    if (!trackingParams.has(key) && !(key === "q" && value === "")) return;
  }
  const boundary = url.pathname.indexOf("/", 1);
  if (boundary < 0 || !prefixes.has(url.pathname.slice(0, boundary))) return;
  const path = url.pathname.slice(boundary);
  if (staticPaths.has(path) || shopIdFromPath(path)) return outputPath(url.pathname);
}
