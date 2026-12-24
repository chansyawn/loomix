import { localePrefix, type Locale } from "@/features/localization/locales";
import { m } from "@/paraglide/messages.js";
import { appBackgroundColor } from "./manifest";

export function appManifestResponse(method: string, locale: Locale): Response {
  if (method !== "GET" && method !== "HEAD")
    return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
  const name = m.site_name({}, { locale });
  const manifest = {
    id: "/",
    name,
    short_name: name,
    lang: locale,
    start_url: localePrefix(locale),
    scope: "/",
    display: "standalone",
    background_color: appBackgroundColor,
    theme_color: appBackgroundColor,
    icons: [192, 512].map((size) => ({
      src: `/icons/app-${size}.png`,
      sizes: `${size}x${size}`,
      type: "image/png",
    })),
  };
  return new Response(method === "GET" ? JSON.stringify(manifest) : null, {
    headers: { "Content-Type": "application/manifest+json; charset=utf-8" },
  });
}
