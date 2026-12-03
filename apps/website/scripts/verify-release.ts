import { verifyPublishedRelease } from "@loomix/resources/release";
import { requireRemoteResources, resolveResourceConfig } from "./resource-config.ts";

export async function verifyWebsiteRelease(
  resourceBaseUrl = requireRemoteResources(resolveResourceConfig("production")),
  full = false,
): Promise<string> {
  await verifyPublishedRelease(resourceBaseUrl, undefined, undefined, undefined, { full });
  return resourceBaseUrl;
}

if (import.meta.main) console.log(`Verified resource release: ${await verifyWebsiteRelease()}`);
