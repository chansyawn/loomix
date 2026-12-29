import fs from "node:fs";
import path from "node:path";
import { datasetLocales } from "@loomix/schema/common";
import {
  assertDatasetLocale,
  datasetFile,
  parseDataset,
  type Dataset,
} from "@loomix/schema/dataset";
import type { readProjector } from "./localization/project.ts";

export function writeDatasets(
  directory: string,
  extracted: Dataset,
  { project, tags }: ReturnType<typeof readProjector>,
) {
  for (const locale of datasetLocales) {
    const candidate =
      locale === "zh-CN"
        ? { ...extracted, gameplayTags: tags.byLocale.get(locale) }
        : project(locale).dataset;
    const dataset = parseDataset(candidate);
    assertDatasetLocale(dataset, locale, extracted);
    const file = path.join(directory, datasetFile(locale));
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(dataset), { flag: "wx" });
  }
}
