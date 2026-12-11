import { verifyPublishedRelease } from "@loomix/resources/release";
import {
  bindingFromManifest,
  requireRemoteResources,
  resolveResourceConfig,
} from "./resource-config.ts";

export async function verifyWebsiteRelease(
  resourceBaseUrl = requireRemoteResources(resolveResourceConfig("production")),
) {
  const { manifest } = await verifyPublishedRelease(resourceBaseUrl);
  return { resourceBaseUrl, views: bindingFromManifest(manifest) };
}

if (import.meta.main) {
  const { resourceBaseUrl } = await verifyWebsiteRelease();
  console.log(`Verified resource release: ${resourceBaseUrl}`);
}
