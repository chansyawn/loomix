import { isDeepStrictEqual } from "node:util";
import { publicDatasetSchema } from "@loomix/resources/dataset-documents";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { builtResourceBindingFile, verifyLocalBuiltResource } from "./built-resource.ts";
import {
  languageNames,
  localePrefix,
  locales,
  resourceLocale,
} from "../src/features/localization/locales.ts";
import { datasetFile, DatasetSchema } from "@loomix/schema/dataset";
import { WebsiteFileDigestSchema } from "@loomix/schema/website-resources";
import { z } from "zod";
import { DATASET_FORMAT_VERSION } from "@loomix/schema/common";
import { dataGuide, site } from "../src/features/site-info/site.ts";
import { canonicalUrl, pages } from "../src/features/site-seo/pages.ts";
import { sitemapXml } from "../src/features/site-seo/sitemap.ts";
import { prerenderFile } from "../src/features/site-seo/prerender.ts";

const client = new URL("../dist/client/", import.meta.url);
if (existsSync(new URL("../public/assets/", import.meta.url)))
  throw new Error("长期缓存目录仅供构建产物使用，请勿在 public/assets 中放置静态文件");
for (const file of readdirSync(new URL("assets/", client), {
  recursive: true,
  withFileTypes: true,
})) {
  if (!file.isDirectory() && !/-[\w-]{8}\.\w+$/.test(file.name))
    throw new Error(`长期缓存的静态资源缺少文件名哈希：${file.name}`);
}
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
  if (urls.some((url) => url.startsWith(`${home}/dev/`)))
    throw new Error(`站点地图包含开发页面：${file}`);
  for (const url of urls) {
    const asset = prerenderFile("GET", new URL(url));
    if (!asset) continue;
    const html = readFileSync(new URL(asset.slice(1), client), "utf8");
    if (!html.includes(`<html lang="${locale}"`) || !html.includes(`rel="canonical" href="${url}"`))
      throw new Error(`预渲染页面的语言或规范网址不正确：${asset}`);
    if (!/<link [^>]*rel="preload"[^>]*as="fetch"[^>]*crossorigin=/i.test(html))
      throw new Error(`预渲染页面缺少完整资料预加载：${asset}`);
  }
}
if (
  readdirSync(client, { encoding: "utf8", recursive: true }).some((file) => file.endsWith(".map"))
) {
  throw new Error("Client source maps must be removed before deployment");
}
for (const icon of [
  "logo.svg",
  "logo.png",
  "icons/app-192.png",
  "icons/app-512.png",
  "icons/apple-touch-icon.png",
]) {
  if (!existsSync(new URL(icon, client))) {
    throw new Error(`Website icon is missing from the client build: ${icon}`);
  }
}
if (existsSync(new URL("resources/", client))) {
  throw new Error("Production deployment must not include local resources");
}
if (!existsSync(new URL(builtResourceBindingFile, client))) {
  throw new Error("Resource version file is missing from the client build");
}
const binding = await verifyLocalBuiltResource();
const guide = readFileSync(new URL("README.md", client), "utf8");
const index = z
  .object({
    guideUrl: z.literal(`https://${site.domain}${dataGuide.href}`),
    schemaUrl: z.literal(`https://${site.domain}/datasets/schema.json`),
    datasetFormatVersion: z.literal(DATASET_FORMAT_VERSION),
    gameVersion: z.literal(binding.gameVersion),
    dataRevision: z.literal(binding.dataRevision),
    resourceRevision: z.literal(binding.resourceRevision),
    datasets: WebsiteFileDigestSchema.extend({
      locale: z.enum(locales),
      url: z.string(),
      versionUrl: z.string(),
    })
      .array()
      .length(locales.length),
  })
  .parse(JSON.parse(readFileSync(new URL("datasets.json", client), "utf8")));
const schema = JSON.parse(readFileSync(new URL("datasets/schema.json", client), "utf8"));
if (
  !isDeepStrictEqual(schema, publicDatasetSchema(index.schemaUrl)) ||
  !guide.includes(`](${index.schemaUrl})`) ||
  !guide.includes("## Data conventions") ||
  guide.includes("{{") ||
  guide.includes("}}")
)
  throw new Error("公开资料说明、索引与 JSON Schema 不一致");
const lines = guide.split("\n");
for (const key of Object.keys(DatasetSchema.shape)) {
  const description: unknown = schema.properties[key]?.description;
  if (
    typeof description !== "string" ||
    !description.trim() ||
    !lines.includes(`- \`${key}\` — ${description}`)
  )
    throw new Error(`资料领域说明缺失或与 JSON Schema 不一致：${key}`);
}
for (const locale of locales) {
  const entry = index.datasets.find((item) => item.locale === locale);
  if (
    entry?.url !== `https://${site.domain}/datasets${localePrefix(locale)}.json` ||
    entry.versionUrl !== `${binding.resourceBaseUrl}${datasetFile(resourceLocale(locale))}` ||
    !lines.includes(`- [${languageNames[locale]}](${entry.url})`)
  )
    throw new Error(`资料集索引条目不正确：${locale}`);
}
if (!existsSync(new URL("../server/wrangler.json", client))) {
  throw new Error("Worker build configuration is missing");
}
console.log("Verified production static assets and Worker build configuration");
