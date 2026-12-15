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
  const guide = `# ${index.name}

> An unofficial multilingual wiki and toolkit for Petit Planet.

AI agents and developers are welcome to explore, index and retrieve public content. No account or API key is required.

## Resources

- [Website](${origin}/)
- [Sitemap](${origin}/sitemap.xml)
- [Dataset index with stable URLs, file sizes and SHA-256 checksums](${origin}${indexPath})
- [JSON Schema for dataset format ${index.datasetFormatVersion}](${index.schemaUrl})

## Downloads

Game version ${gameVersion} · Data revision ${dataRevision} · Resource revision ${resourceRevision}${publishedAt ? ` · Published ${publishedAt}` : ""}

${index.datasets.map(({ locale, versionUrl }) => `- [${languageNames[locale]} (${locale})](${versionUrl})`).join("\n")}

## Data structure

${Object.entries(datasetSections)
  .map(([key, description]) => `- \`${key}\` — ${description}`)
  .join("\n")}

## Relationships

IDs identify records across languages within the same dataset. Names may repeat. The Simplified Chinese download uses \`zh-CN\` in \`context.locale\`.

- In \`catalog.purchaseOffers\`, \`shopId\` refers to \`catalog.shops[].id\`. Both \`deliveredItemId\` and \`currencyItemId\` refer to \`catalog.items[].id\`.
- Items store direct tag IDs. Ancestor tags follow the hierarchy in \`gameplayTags.tags\`.
- Items with \`kind: "reference"\` support other records. A record's presence does not guarantee availability in the game.

The schema describes file structure. It does not check ID uniqueness or whether references resolve.

## Rights

Loomix dedicates its rights in original data and compilations to the public domain under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). This includes commercial use and model training without attribution.

Game content and other third-party materials remain subject to their respective owners’ rights. Other original site content is available under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) unless otherwise stated.
`;
  return new Map([
    [dataGuide.href, guide],
    [indexPath, JSON.stringify(index)],
    [schemaPath, JSON.stringify(schema)],
  ]);
}
