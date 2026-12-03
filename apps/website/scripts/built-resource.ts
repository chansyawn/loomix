import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { verifyPublishedRelease, parseReleaseBase } from "@loomix/resources/release";
import { WebsiteResourceBindingSchema } from "@loomix/schema/website-resources";
import type {
  WebsiteResourceBinding,
  WebsiteResourceManifest,
} from "@loomix/schema/website-resources";
import { z } from "zod";
import { requireRemoteResources, resolveResourceConfig } from "./resource-config.ts";

export const builtResourceFile = "resource-version.json";

const builtBindingSchema = z.strictObject({
  resourceBaseUrl: z.string(),
  binding: WebsiteResourceBindingSchema,
});

export function verifyResourceBinding(input: unknown, expectedResourceBaseUrl: string) {
  const { resourceBaseUrl: value, binding } = builtBindingSchema.parse(input);
  const resourceBaseUrl = parseReleaseBase(value).href;
  if (resourceBaseUrl !== expectedResourceBaseUrl) {
    throw new Error(
      `Website resource URL mismatch: expected ${expectedResourceBaseUrl}, found ${resourceBaseUrl}`,
    );
  }
  return { resourceBaseUrl, binding };
}

export function assertResourceBinding(
  binding: WebsiteResourceBinding,
  manifest: WebsiteResourceManifest,
) {
  const { files: _files, images: _images, ...expected } = manifest;
  assert.deepEqual(binding, expected, "Website build resource binding");
}

export async function verifyBuiltResource(
  request: typeof fetch = fetch,
  file = new URL(`../dist/client/${builtResourceFile}`, import.meta.url),
  expectedResourceBaseUrl = requireRemoteResources(resolveResourceConfig("production")),
) {
  const { resourceBaseUrl, binding } = verifyResourceBinding(
    JSON.parse(await readFile(file, "utf8")),
    expectedResourceBaseUrl,
  );
  const { marker, manifest } = await verifyPublishedRelease(resourceBaseUrl, request);
  assertResourceBinding(binding, manifest);
  return { resourceBaseUrl, marker };
}

if (import.meta.main) {
  const { resourceBaseUrl, marker } = await verifyBuiltResource();
  console.log(`Verified built resource binding: ${resourceBaseUrl} (${marker.manifestSha256})`);
}
