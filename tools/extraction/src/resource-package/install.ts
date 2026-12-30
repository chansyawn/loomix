import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import fs from "node:fs";
import { activeResourcePackageFile } from "@loomix/resources/website-resources";
import { inventory } from "../workflow/hashing.ts";
import { writeJson } from "../workflow/json.ts";
import path from "node:path";
import { websiteDirectory } from "../paths.ts";
import { withLock } from "@loomix/resources/lock";
import { resolveStage, type StageLocation } from "../workflow/manifest.ts";
import { verifyPackageForInstallation, verifyResourcePackage } from "../verify.ts";
import type { PackageVerification } from "../verify.ts";
import { WEBSITE_RESOURCE_DIRECTORY } from "./files.ts";
import { replaceLocalResources } from "./replace.ts";

export async function installLocalResources(
  resourcePackageReference: string,
  verification?: PackageVerification,
): Promise<StageLocation> {
  const resourcePackage = resolveStage("resource-package", resourcePackageReference);
  const { directory } = resourcePackage;
  await withLock(`${directory}.lock`, async () => {
    await withLock(`${websiteDirectory}.lock`, async () => {
      const manifest = verification
        ? await verifyPackageForInstallation(resourcePackage, verification)
        : await verifyResourcePackage(resourcePackage);
      const prefix = `${WEBSITE_RESOURCE_DIRECTORY}/`;
      const expected = manifest.outputs
        .filter((file) => file.path.startsWith(prefix))
        .map((file) => ({ ...file, path: file.path.slice(prefix.length) }))
        .sort((left, right) => (left.path < right.path ? -1 : left.path > right.path ? 1 : 0));
      const output = path.join(websiteDirectory, "releases", resourcePackage.id);
      if (fs.existsSync(output)) {
        assert.deepEqual(await inventory(output), expected, "已安装版本的文件与资源包不符");
      } else {
        await replaceLocalResources(
          path.join(directory, WEBSITE_RESOURCE_DIRECTORY),
          output,
          expected,
        );
      }
      const pending = path.join(websiteDirectory, `.active-${randomUUID()}.json`);
      try {
        writeJson(pending, { packageId: resourcePackage.id });
        fs.renameSync(pending, path.join(websiteDirectory, activeResourcePackageFile));
      } finally {
        fs.rmSync(pending, { force: true });
      }
    });
  });
  return resourcePackage;
}
