import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";
import { expect, test } from "vite-plus/test";
import { vignette } from "../../../../packages/schema/tests/fixture.ts";
import { loadWebsiteResources } from "@loomix/resources/website-resources";
import { assemble } from "../extraction/assemble/index.ts";
import { freezeFlowerFixture } from "../extraction/fixtures/flower-breeding.ts";
import { readCandidate, writeAssembly } from "../extraction/bundle.ts";
import { clientReadRecordsFixture } from "../extraction/fixtures/client-read-records.ts";
import { CLIENT_READ_RECORDS_FILE, DATASET_FILE } from "../extraction/files.ts";
import { objectIdentity } from "../extraction/images/model.ts";
import { digest, inventory } from "../workflow/hashing.ts";
import { writeJson } from "../workflow/json.ts";
import { repoRoot } from "../paths.ts";
import { runProcess } from "../workflow/process.ts";
import { translatedWebsiteLocales } from "@loomix/schema/website-resources";
import { renderImages } from "./images.ts";
import { renderVideos } from "./videos.ts";
import { validatePackageWebsite } from "./verify.ts";
import { projectTagNames } from "./localization/tags.ts";
import { replaceLocalResources } from "./replace.ts";
import { WEBSITE_RESOURCE_DIRECTORY } from "./files.ts";

test("小栖地及其配图可从提取结果打包、验证并安装", async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "loomix-vignette-package-"));
  try {
    const directory = path.join(root, "extraction");
    const work = path.join(root, "resource-package");
    const output = path.join(root, "website");
    fs.mkdirSync(path.join(directory, "originals"), { recursive: true });
    const observations = clientReadRecordsFixture();
    const template = vignette();
    const use = `vignette:${template.id}:illustration`;
    const packageSha256 = "a".repeat(64);
    const object = objectIdentity(packageSha256, "Sprite", "1");
    const png = await sharp({ create: { width: 12, height: 6, channels: 4, background: "green" } })
      .png()
      .toBuffer();
    const sha256 = digest(png);
    const file = `originals/${sha256}.png`;
    const originals = [{ object, file, sha256, width: 12, height: 6 }];
    fs.writeFileSync(path.join(directory, file), png);
    observations.vignettes.candidates.push({ id: 2, name: "花株" });
    observations.vignettes.templates.push({ ...template, illustration: { use } });
    observations.imageObjects.push({
      key: object,
      packageSha256,
      source: "fixture.blk",
      assetType: "Sprite",
      pathId: "1",
      container: "vignette/flowerbed",
      resourceName: "Flowerbed",
    });
    observations.imageNeeds.push({
      id: use,
      owner: { kind: "vignette", id: template.id, field: "illustration" },
      variant: "illustration",
      required: true,
      reason: "unconfigured",
      sources: [],
      references: ["vignette/flowerbed"],
      candidates: [{ object, reference: "vignette/flowerbed", rank: 0 }],
    });
    writeJson(path.join(directory, CLIENT_READ_RECORDS_FILE), observations);
    writeJson(path.join(directory, "originals.json"), originals);
    writeJson(path.join(directory, "videos.json"), []);
    const flowerBreeding = freezeFlowerFixture(directory);
    writeAssembly(directory, assemble(observations, originals, flowerBreeding));
    const bundle = readCandidate(directory);
    expect(bundle.imageJobs).toMatchObject([{ assetId: object, variant: "illustration" }]);

    await renderImages(work, bundle, await renderVideos(work, bundle, null));
    const website = path.join(work, WEBSITE_RESOURCE_DIRECTORY);
    const translations = path.join(root, "translations");
    fs.mkdirSync(translations);
    for (const locale of translatedWebsiteLocales)
      writeJson(path.join(translations, `${locale}.json`), {
        dataset: { ...bundle.dataset, context: { ...bundle.dataset.context, locale } },
      });
    await runProcess(process.execPath, [
      path.join(repoRoot, "apps/website/scripts/generate-resource-views.ts"),
      website,
      path.join(directory, DATASET_FILE),
      translations,
    ]);
    const tags = projectTagNames({ tags: [], names: new Map() }, () => null, {});
    const projector = {
      tags,
      project: (locale: (typeof translatedWebsiteLocales)[number]) => ({
        dataset: { ...bundle.dataset, context: { ...bundle.dataset.context, locale } },
        missingDescriptions: [],
      }),
    };
    await validatePackageWebsite(work, bundle.dataset, projector);
    await replaceLocalResources(website, output, await inventory(website));
    const resources = await loadWebsiteResources(output);
    expect(resources.dataset).toEqual(bundle.dataset);
    expect(resources.imageIndex.conceptIcons).toEqual(bundle.dataset.conceptIcons);
    expect(resources.manifest.views.files).toContainEqual(
      expect.objectContaining({ path: `zh-CN/vignettes/details/${template.id}.json` }),
    );
    expect(resources.manifest.views.files).toContainEqual(
      expect.objectContaining({ path: `ja/vignettes/details/${template.id}.json` }),
    );
    expect(resources.imageIndex.images).toMatchObject([
      { assetId: object, variant: "illustration", width: 12, height: 6 },
    ]);
    fs.appendFileSync(path.join(website, resources.imageIndex.images[0].file), "changed");
    await expect(validatePackageWebsite(work, bundle.dataset, projector)).rejects.toThrow(
      "Image SHA-256 or size mismatch",
    );
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
