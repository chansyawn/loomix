import { readFileSync } from "node:fs";
import { DATASET_FORMAT_VERSION, type Source } from "@loomix/schema/common";
import { datasetJsonSchema, datasetSections } from "@loomix/schema/dataset/json-schema";

const name = "Loomix";
const description = "Multilingual game data for Petit Planet.";

export function publicDatasetSchema(schemaUrl: string) {
  return { ...datasetJsonSchema(), $id: schemaUrl, title: `${name} Dataset`, description };
}

type DatasetDownload = {
  locale: string;
  languageName: string;
  url: string;
  versionUrl: string;
  sha256: string;
  bytes: number;
};

type DatasetPublication = {
  source: Source;
  origin: string;
  indexUrl: string;
  schemaUrl: string;
  guideUrl: string;
  publishedAt?: string;
  downloads: readonly DatasetDownload[];
};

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

export function buildDatasetDocuments({
  source,
  origin,
  indexUrl,
  schemaUrl,
  guideUrl,
  publishedAt,
  downloads,
}: DatasetPublication) {
  const { gameVersion, dataRevision, resourceRevision } = source;
  const index = {
    name,
    description,
    gameVersion,
    dataRevision,
    resourceRevision,
    publishedAt,
    datasetFormatVersion: DATASET_FORMAT_VERSION,
    schemaUrl,
    guideUrl,
    datasets: downloads.map(({ languageName: _name, ...entry }) => entry),
  };
  const schema = publicDatasetSchema(schemaUrl);
  const guide = renderGuide(
    readFileSync(new URL("./templates/README.md", import.meta.url), "utf8"),
    {
      name: index.name,
      origin,
      indexUrl,
      schemaUrl: index.schemaUrl,
      gameVersion,
      dataRevision: String(dataRevision),
      resourceRevision: String(resourceRevision),
      formatVersion: String(index.datasetFormatVersion),
      published: publishedAt ? `\n- Published: ${publishedAt.slice(0, 10)}` : "",
      downloads: downloads.map(({ languageName, url }) => `- [${languageName}](${url})`).join("\n"),
      sections: Object.entries(datasetSections)
        .map(([key, description]) => `- \`${key}\` — ${description}`)
        .join("\n"),
    },
  );

  return { guide, index: JSON.stringify(index), schema: JSON.stringify(schema) };
}
