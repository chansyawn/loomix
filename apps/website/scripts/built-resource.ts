import { readFile } from "node:fs/promises";
import { verifyPublishedManifest } from "@loomix/resources/release";
import type { PublishedWebsiteResourceManifest } from "@loomix/schema/website-resources";
import { parseResourceAddressConfig } from "./resource-address-config.ts";
import {
  bindingFromManifest,
  requireRemoteResources,
  resolveResourceConfig,
} from "./resource-config.ts";

export const builtResourceBindingFile = "resource-binding.json";

export function verifyResourceBinding(input: unknown, expectedResourceBaseUrl: string): string {
  const { resourceBaseUrl } = parseResourceAddressConfig(input);
  if (resourceBaseUrl !== expectedResourceBaseUrl) {
    throw new Error(
      `Website resource URL mismatch: expected ${expectedResourceBaseUrl}, found ${resourceBaseUrl}`,
    );
  }
  return resourceBaseUrl;
}

export function verifyViewBinding(
  input: unknown,
  manifest: PublishedWebsiteResourceManifest,
): void {
  const { views } = parseResourceAddressConfig(input);
  const expected = bindingFromManifest(manifest);
  if (
    views.formatVersion !== expected.formatVersion ||
    views.locale !== expected.locale ||
    views.gameVersion !== expected.gameVersion
  )
    throw new Error("网站构建与已发布资料的语言、版本或来源不一致");
}

export async function verifyBuiltResource(
  request: typeof fetch = fetch,
  file = new URL(`../dist/client/${builtResourceBindingFile}`, import.meta.url),
  expectedResourceBaseUrl = requireRemoteResources(resolveResourceConfig("production")),
) {
  const binding: unknown = JSON.parse(await readFile(file, "utf8"));
  const resourceBaseUrl = verifyResourceBinding(binding, expectedResourceBaseUrl);
  const { marker, manifest } = await verifyPublishedManifest(resourceBaseUrl, request);
  verifyViewBinding(binding, manifest);
  return { resourceBaseUrl, marker };
}

if (import.meta.main) {
  const { resourceBaseUrl, marker } = await verifyBuiltResource();
  console.log(`Verified built resource binding: ${resourceBaseUrl} (${marker.manifestSha256})`);
}
