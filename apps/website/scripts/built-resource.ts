import { readFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import { verifyPublishedManifest } from "@loomix/resources/release";
import {
  parseResourceAddressConfig,
  type PublishedResourceBinding,
} from "./resource-address-config.ts";
import {
  requireRemoteResources,
  resolveResourceConfig,
  verifyResourceVersion,
} from "./resource-config.ts";

export const builtResourceBindingFile = "resource-binding.json";

export function verifyResourceBinding(
  input: unknown,
  expected: PublishedResourceBinding,
): PublishedResourceBinding {
  const binding = parseResourceAddressConfig(input);
  for (const key of Object.keys(binding) as (keyof PublishedResourceBinding)[]) {
    if (binding[key] !== expected[key]) throw new Error(`网站构建的资源绑定不符：${key}`);
  }
  return binding;
}

export async function verifyLocalBuiltResource(
  file = new URL(`../dist/client/${builtResourceBindingFile}`, import.meta.url),
  expected = requireRemoteResources(resolveResourceConfig("production")),
) {
  const binding: unknown = JSON.parse(await readFile(file, "utf8"));
  return verifyResourceBinding(binding, expected);
}

export async function verifyBuiltResource(
  request: typeof fetch = fetch,
  file?: URL,
  expected?: PublishedResourceBinding,
) {
  const binding = await verifyLocalBuiltResource(file, expected);
  const { manifest } = await verifyPublishedManifest(
    binding.resourceBaseUrl,
    request,
    undefined,
    binding.manifestSha256,
  );
  verifyResourceVersion(binding, manifest);
  return binding;
}

if (import.meta.main) {
  const { values } = parseArgs({ options: { local: { type: "boolean" } } });
  const binding = values.local ? await verifyLocalBuiltResource() : await verifyBuiltResource();
  console.log(
    `Verified built resource binding: ${binding.resourceBaseUrl} (${binding.manifestSha256})`,
  );
}
