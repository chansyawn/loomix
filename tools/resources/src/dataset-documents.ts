import { readFileSync } from "node:fs";
import { flowerBreedingReferences } from "@loomix/schema/catalog";
import { DATASET_FORMAT_VERSION, type Source } from "@loomix/schema/common";
import { datasetJsonSchema, datasetSections } from "@loomix/schema/dataset/json-schema";

const name = "Loomix";
const description = "Multilingual game data for Petit Planet.";

export function publicDatasetSchema(schemaUrl?: string) {
  return {
    ...datasetJsonSchema(),
    ...(schemaUrl && { $id: schemaUrl }),
    title: `${name} Dataset`,
    description,
  };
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
  origin?: string;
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
  // 离线导出只在索引中使用相对地址。Schema 自身不声明依赖部署位置的标识。
  const schema = publicDatasetSchema(origin ? schemaUrl : undefined);
  const guide = renderGuide(
    readFileSync(new URL("./templates/README.md", import.meta.url), "utf8"),
    {
      name: index.name,
      siteLinks: origin ? `[Website](${origin}/) · [Sitemap](${origin}/sitemap.xml) · ` : "",
      credit: origin ? `[${name}](${origin}/)` : name,
      breedingReferences: flowerBreedingReferences
        .map(({ name, url }) => `[${name}](${url})`)
        .join(" and "),
      downloadNote: origin
        ? "Download links follow the current release and may redirect."
        : "Paths in the index are relative to its directory. Images and videos are distributed separately.",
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
