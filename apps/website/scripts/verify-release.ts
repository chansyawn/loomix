import {
  parseReleaseBase,
  verifyPublishedRelease,
  type ReportProgress,
} from "@loomix/resources/release";
import {
  bindingFromManifest,
  requireRemoteResources,
  resolveResourceConfig,
  verifyResourceVersion,
} from "./resource-config.ts";
import { releaseChecks, runReleaseChecks } from "./release-checks/index.ts";
import type { PublishedResourceBinding } from "./resource-address-config.ts";

export async function verifyWebsiteRelease(
  target: string | PublishedResourceBinding = requireRemoteResources(
    resolveResourceConfig("production"),
  ),
  request: typeof fetch = fetch,
  report?: ReportProgress,
) {
  const resourceBaseUrl =
    typeof target === "string" ? parseReleaseBase(target).href : target.resourceBaseUrl;
  const { marker, manifest, resources, publishedAt } = await verifyPublishedRelease(
    resourceBaseUrl,
    request,
    undefined,
    typeof target === "string" ? undefined : target.manifestSha256,
    report,
  );
  if (typeof target !== "string") verifyResourceVersion(target, manifest, publishedAt);
  await runReleaseChecks(resources, releaseChecks, console.error);
  return {
    resourceBaseUrl,
    manifestSha256: marker.manifestSha256,
    ...bindingFromManifest(manifest, publishedAt),
  };
}
