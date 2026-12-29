import fs from "node:fs";
import path from "node:path";
import { buildDatasetDocuments } from "@loomix/resources/dataset-documents";
import { datasetLocales } from "@loomix/schema/common";
import { datasetFile } from "@loomix/schema/dataset";
import { readVerifiedExtraction, verifyUnchangedExtraction } from "./extraction/bundle.ts";
import { artifactsRoot, clientsRoot, websiteDirectory } from "./paths.ts";
import { writeDatasets } from "./resource-package/datasets.ts";
import { readProjector } from "./resource-package/localization/project.ts";
import { removeWithin } from "./workflow/fs.ts";
import { hashFile } from "./workflow/hashing.ts";
import { profileHash } from "./workflow/identity.ts";
import { resolveStage } from "./workflow/manifest.ts";

function requireNewDirectory(output: string) {
  if (fs.lstatSync(output, { throwIfNoEntry: false }))
    throw new Error(`资料导出目录已存在：${output}`);
}

function exportParent(output: string) {
  const parent = path.dirname(output);
  let existing = parent;
  while (!fs.existsSync(existing) && path.dirname(existing) !== existing)
    existing = path.dirname(existing);
  // 先解析现有祖先，避免经由别名在只读快照或封存目录里创建子目录。
  const location = fs.realpathSync(existing);
  for (const root of [artifactsRoot(), clientsRoot(), websiteDirectory]) {
    if (!fs.existsSync(root)) continue;
    const relative = path.relative(fs.realpathSync(root), location);
    if (relative !== ".." && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative))
      throw new Error(`请将资料导出到快照、封存产物和已安装资源以外的目录：${output}`);
  }
  return parent;
}

export async function exportDatasets(reference: string, output: string) {
  requireNewDirectory(output);
  const { directory, id } = resolveStage("extraction", reference);
  const parent = exportParent(output);
  const { manifest, dataset } = await readVerifiedExtraction(directory, id);
  if (manifest.profileHash !== profileHash) throw new Error("提取配置已变更，请重新提取");

  fs.mkdirSync(parent, { recursive: true });
  const staging = fs.mkdtempSync(path.join(parent, ".datasets-"));
  try {
    writeDatasets(staging, dataset, readProjector(directory, dataset));
    const downloads = await Promise.all(
      datasetLocales.map(async (locale) => {
        const url = datasetFile(locale);
        const file = await hashFile(path.join(staging, url));
        return { locale, languageName: locale, url, versionUrl: url, ...file };
      }),
    );
    const indexUrl = "datasets.json";
    const guideUrl = "README.md";
    const schemaUrl = "datasets/schema.json";
    const { guide, index, schema } = buildDatasetDocuments({
      source: dataset.source,
      indexUrl,
      guideUrl,
      schemaUrl,
      downloads,
    });
    fs.mkdirSync(path.join(staging, path.dirname(schemaUrl)));
    fs.writeFileSync(path.join(staging, schemaUrl), schema);
    fs.writeFileSync(path.join(staging, guideUrl), guide);
    fs.writeFileSync(path.join(staging, indexUrl), index);
    await verifyUnchangedExtraction(directory, manifest);
    requireNewDirectory(output);
    fs.renameSync(staging, output);
  } finally {
    removeWithin(staging, parent);
  }
}
