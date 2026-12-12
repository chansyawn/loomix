import { locales } from "./features/localization/locales";

const prefixes = locales.map((locale) => `/${locale.toLowerCase()}`);

function replacementPath(pathname: string) {
  const path = pathname.replace(/\/$/, "");
  if (path === "/catalog") return "/omnidex";
  if (path === "/dress-up") return "/clothing";
  const detail = /^\/(catalog|starsea\/islets)\/([1-9]\d*)$/.exec(path);
  if (detail) return `/${detail[1] === "catalog" ? "omnidex" : "islets"}/${detail[2]}`;
}

export function legacyRedirect(method: string, url: URL) {
  if (method !== "GET" && method !== "HEAD") return;
  const prefix = prefixes.find((value) => url.pathname.startsWith(`${value}/`)) ?? "";
  const path = replacementPath(url.pathname.slice(prefix.length));
  if (!path) return;

  return new Response(null, {
    status: 308,
    headers: { Location: `${prefix}${path}${url.search}` },
  });
}
