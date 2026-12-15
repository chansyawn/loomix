import { datasetFile } from "@loomix/schema/website-resources";
import { localePrefix, locales, resourceLocale, type Locale } from "../localization/locales.ts";

export function datasetPath(locale: Locale) {
  return `/datasets${localePrefix(locale)}.json`;
}

export function datasetResponse(pathname: string, method: string, base: string): Response {
  const locale = locales.find((language) => datasetPath(language) === pathname);
  if (!locale) return new Response(null, { status: 404 });
  if (method !== "GET" && method !== "HEAD")
    return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
  return new Response(null, {
    status: 307,
    headers: {
      Location: `${base}${datasetFile(resourceLocale(locale))}`,
      "Cache-Control": "no-store",
    },
  });
}
