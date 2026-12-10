import { downloadRelease } from "@loomix/resources/release";
import { releaseChecks, runReleaseChecks } from "./release-checks/index.ts";
import {
  bindingFromManifest,
  requireRemoteResources,
  resolveResourceConfig,
} from "./resource-config.ts";

export async function verifyWebsiteRelease(
  resourceBaseUrl = requireRemoteResources(resolveResourceConfig("production")),
  log?: (message: string) => void,
) {
  const resources = await downloadRelease(resourceBaseUrl);
  await runReleaseChecks(resources, releaseChecks, log);
  const views = bindingFromManifest(resources.manifest);
  return { resourceBaseUrl, ...(views && { views }) };
}

if (import.meta.main) {
  const { resourceBaseUrl } = await verifyWebsiteRelease();
  console.log(`Verified resource release: ${resourceBaseUrl}`);
}
