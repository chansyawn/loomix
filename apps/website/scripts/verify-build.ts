import { existsSync, readdirSync, readFileSync } from "node:fs";
import { builtResourceBindingFile } from "./built-resource.ts";
import { localePrefix, locales } from "../src/features/localization/locales.ts";
import { canonicalUrl, pages } from "../src/features/site-seo/pages.ts";
import { sitemapXml } from "../src/features/site-seo/sitemap.ts";

const client = new URL("../dist/client/", import.meta.url);
if (readFileSync(new URL("sitemap.xml", client), "utf8") !== sitemapXml())
  throw new Error("站点地图索引与支持语言不一致");
for (const locale of locales) {
  const file = `${localePrefix(locale).slice(1)}/sitemap.xml`;
  const xml = readFileSync(new URL(file, client), "utf8");
  const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]!);
  const home = canonicalUrl("/", locale);
  if (
    urls.length <= Object.keys(pages).length ||
    !urls.includes(home) ||
    urls.some((url) => url !== home && !url.startsWith(`${home}/`)) ||
    sitemapXml(urls) !== xml
  )
    throw new Error(`站点地图缺少页面或语言前缀不正确：${file}`);
}
if (
  readdirSync(client, { encoding: "utf8", recursive: true }).some((file) => file.endsWith(".map"))
) {
  throw new Error("Client source maps must be removed before deployment");
}
if (!existsSync(new URL("logo.png", client))) {
  throw new Error("Website logo is missing from the client build");
}
for (const icon of ["icons/app-192.png", "icons/app-512.png", "icons/apple-touch-icon.png"]) {
  if (!existsSync(new URL(icon, client))) {
    throw new Error(`Website app icon is missing from the client build: ${icon}`);
  }
}
if (existsSync(new URL("resources/", client))) {
  throw new Error("Production deployment must not include local resources");
}
if (!existsSync(new URL(builtResourceBindingFile, client))) {
  throw new Error("Resource version file is missing from the client build");
}
if (!existsSync(new URL("../server/wrangler.json", client))) {
  throw new Error("Worker build configuration is missing");
}
console.log("Verified production static assets and Worker build configuration");
