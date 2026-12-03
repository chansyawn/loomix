import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import type { ImageIndex } from "@loomix/schema/assets";
import type { Dataset } from "@loomix/schema/dataset";
import {
  WEBSITE_FORMAT_VERSION,
  WEBSITE_RESOURCE_MANIFEST_FILE,
  WebsiteResourceManifestSchema,
  pagePath,
} from "@loomix/schema/website-resources";
import type { PageKey, WebsiteResourceManifest } from "@loomix/schema/website-resources";
import { parsePage } from "@loomix/schema/website-views/documents";
import { digest } from "../../workflow/hashing.ts";
import { writeJson } from "../../workflow/json.ts";
import { expectedPages, projectPages } from "./pages.ts";

export function writePages(directory: string, dataset: Dataset, index: ImageIndex) {
  const { datasetId, locale } = dataset.context;
  const expected = new Set(expectedPages(dataset));
  const seen = new Set<PageKey>();
  const files: WebsiteResourceManifest["files"] = [];
  projectPages(dataset, index, (page, value) => {
    if (!expected.has(page) || seen.has(page))
      throw new Error(`Unexpected or duplicate page: ${page}`);
    seen.add(page);
    const relative = pagePath(locale, page);
    const file = path.join(directory, relative);
    const bytes = Buffer.from(JSON.stringify(value));
    parsePage(page, JSON.parse(bytes.toString("utf8")));
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, bytes);
    files.push({ path: relative, sha256: digest(bytes), bytes: bytes.length });
  });
  assert.deepEqual([...seen].sort(), [...expected], "Website page coverage");
  const images = [
    ...new Map(
      index.images.map(({ assetId: _asset, variant: _variant, ...image }) => [image.sha256, image]),
    ).values(),
  ].sort((left, right) => left.file.localeCompare(right.file, "en"));
  const manifest = WebsiteResourceManifestSchema.parse({
    datasetId,
    locale,
    source: dataset.source,
    formatVersion: WEBSITE_FORMAT_VERSION,
    files: files.sort((left, right) => left.path.localeCompare(right.path, "en")),
    images,
  });
  writeJson(path.join(directory, WEBSITE_RESOURCE_MANIFEST_FILE), manifest);
}
