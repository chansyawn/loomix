import { localePrefix, locales } from "./features/localization/locales";

const prefixes = locales.map(localePrefix);

function replacementPath(path: string) {
  if (path === "/catalog") return "/omnidex";
  if (path === "/dress-up") return "/clothing";
  const detail = /^\/(catalog|starsea\/islets)\/([1-9]\d*)$/.exec(path);
  if (detail) return `/${detail[1] === "catalog" ? "omnidex" : "islets"}/${detail[2]}`;
}

const collectionViews = new Map([
  ["furniture", ["items", "sets"]],
  ["clothing", ["items", "sets", "appearances"]],
  ["creatures", ["items", "series"]],
  ["plants", ["items", "series"]],
  ["dishes", ["items", "series"]],
  ["miscellany", ["items"]],
]);

function collectionPath(path: string) {
  if (path === "/collections/all") return "/omnidex";
  const record = /^\/collections\/records\/([1-9]\d*)$/.exec(path);
  if (record) return `/omnidex/${record[1]}`;
  const match = /^\/(collections?)\/(\w+)(?:\/(\w+)\/([1-9]\d*))?$/.exec(path);
  if (!match) return;
  const [, root, category, view, id] = match;
  const views = collectionViews.get(category!);
  if (!views) return;
  if (!view) return category === "miscellany" ? "/miscellaneous" : `/${category}`;
  if (root === "collection" && views.includes(view)) return `/omnidex/${id}`;
}

function redirectLocation(url: URL) {
  const prefix = prefixes.find((value) => url.pathname.startsWith(`${value}/`)) ?? "";
  const source = url.pathname.slice(prefix.length).replace(/\/$/, "");
  const collection = collectionPath(source);
  if (collection) return `${prefix || "/zh-hans"}${collection}`;
  if (source === "/life-guide") {
    const params = new URLSearchParams(url.search);
    params.set("view", "guide");
    return `${prefix}/handbook?${params}`;
  }
  const path = replacementPath(source);
  if (path) return `${prefix}${path}${url.search}`;
}

export function legacyRedirect(method: string, url: URL) {
  if (method !== "GET" && method !== "HEAD") return;
  const location = redirectLocation(url);
  if (location) return new Response(null, { status: 308, headers: { Location: location } });
}
