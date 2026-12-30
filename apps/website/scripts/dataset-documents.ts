import { buildDatasetDocuments } from "@loomix/resources/dataset-documents";
import { datasetFile } from "@loomix/schema/dataset";
import type { WebsiteResourceManifest } from "@loomix/schema/website-resources";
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

export function datasetDocuments(
  manifest: WebsiteResourceManifest,
  base: string,
  publishedAt?: string,
) {
  const documents = buildDatasetDocuments({
    source: manifest.source,
    origin,
    publishedAt,
    indexUrl: origin + indexPath,
    schemaUrl: origin + schemaPath,
    guideUrl: origin + dataGuide.href,
    downloads: locales.map((locale) => {
      const language = resourceLocale(locale);
      return {
        locale,
        languageName: languageNames[locale],
        url: origin + datasetPath(locale),
        versionUrl: `${base}${datasetFile(language)}`,
        ...manifest.languages[language].dataset,
      };
    }),
  });
  return new Map([
    [dataGuide.href, documents.guide],
    [indexPath, documents.index],
    [schemaPath, documents.schema],
  ]);
}
