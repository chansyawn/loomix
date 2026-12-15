import { readFileSync } from "node:fs";
import { DATASET_FORMAT_VERSION } from "@loomix/schema/common";
import { datasetJsonSchema, datasetSections } from "@loomix/schema/dataset/json-schema";
import { datasetFile, type WebsiteResourceManifest } from "@loomix/schema/website-resources";
import { languageNames, locales, resourceLocale } from "../src/features/localization/locales.ts";
import { datasetPath } from "../src/features/resources/datasets.ts";
import { dataGuide, site } from "../src/features/site-info/site.ts";

const origin = `https://${site.domain}`;
const indexPath = "/datasets.json";
const schemaPath = "/datasets/schema.json";
export const documentTypes = new Map([
  [dataGuide.href, dataGuide.type],
  [indexPath, "application/json"],
  [schemaPath, "application/schema+json"],
]);

export function renderGuide(template: string, values: Record<string, string>) {
  const missing = new Set(Object.keys(values));
  const guide = template.replace(/\{\{(\w+)\}\}/g, (_, key: string) => {
    if (!Object.hasOwn(values, key)) throw new Error(`资料说明模板含未知占位符：${key}`);
    missing.delete(key);
    return values[key]!;
  });
  if (missing.size) throw new Error(`资料说明模板缺少占位符：${[...missing].join(", ")}`);
  if (guide.includes("{{") || guide.includes("}}")) throw new Error("资料说明模板占位符格式错误");
  return guide;
}

export function datasetDocuments(
  manifest: WebsiteResourceManifest,
  base: string,
  publishedAt?: string,
) {
  const { gameVersion, dataRevision, resourceRevision } = manifest.source;
  const index = {
    name: "Loomix",
    description: "Multilingual game data for Petit Planet.",
    gameVersion,
    dataRevision,
    resourceRevision,
    publishedAt,
    datasetFormatVersion: DATASET_FORMAT_VERSION,
    schemaUrl: origin + schemaPath,
    guideUrl: origin + dataGuide.href,
    datasets: locales.map((locale) => {
      const language = resourceLocale(locale);
      return {
        locale,
        url: origin + datasetPath(locale),
        versionUrl: `${base}${datasetFile(language)}`,
        ...manifest.languages[language].dataset,
      };
    }),
  };
  const schema = {
    ...datasetJsonSchema(),
    $id: index.schemaUrl,
    title: `${index.name} Dataset`,
    description: index.description,
  };
  const guide = renderGuide(
    readFileSync(new URL("./templates/README.md", import.meta.url), "utf8"),
    {
      name: index.name,
      origin,
      indexUrl: origin + indexPath,
      schemaUrl: index.schemaUrl,
      gameVersion,
      dataRevision: String(dataRevision),
      resourceRevision: String(resourceRevision),
      formatVersion: String(index.datasetFormatVersion),
      published: publishedAt ? `\n- Published: ${publishedAt.slice(0, 10)}` : "",
      downloads: index.datasets
        .map(({ locale, url }) => `- [${languageNames[locale]}](${url})`)
        .join("\n"),
      sections: Object.entries(datasetSections)
        .map(([key, description]) => `- \`${key}\` — ${description}`)
        .join("\n"),
    },
  );
  return new Map([
    [dataGuide.href, guide],
    [indexPath, JSON.stringify(index)],
    [schemaPath, JSON.stringify(schema)],
  ]);
}
