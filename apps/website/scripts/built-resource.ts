import { translatedWebsiteLocales } from "@loomix/schema/website-resources";
import { readFile } from "node:fs/promises";
import { isDeepStrictEqual, parseArgs } from "node:util";
import { verifyPublishedManifest } from "@loomix/resources/release";
import {
  parseResourceAddressConfig,
  type PublishedResourceBinding,
} from "@loomix/resources/resource-address-config";
import {
  requireRemoteResources,
  resolveResourceConfig,
  verifyResourceVersion,
} from "@loomix/resources/resource-config";

export const builtResourceBindingFile = "resource-binding.json";

export function verifyResourceBinding(
  input: unknown,
  expected: PublishedResourceBinding,
): PublishedResourceBinding {
  const binding = parseResourceAddressConfig(input);
  for (const key of Object.keys({
    ...expected,
    ...binding,
  }) as (keyof PublishedResourceBinding)[]) {
    if (!isDeepStrictEqual(binding[key], expected[key]))
      throw new Error(`网站构建的资源绑定不符：${key}`);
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
  requireTranslations = false,
) {
  const binding = await verifyLocalBuiltResource(file, expected);
  const { manifest, publishedAt } = await verifyPublishedManifest(
    binding.resourceBaseUrl,
    request,
    undefined,
    binding.manifestSha256,
  );
  verifyResourceVersion(binding, manifest, publishedAt);
  if (
    requireTranslations &&
    !translatedWebsiteLocales.every((locale) => manifest.languages[locale])
  )
    throw new Error("网站部署需要包含全部语言的网站资源版本");
  return binding;
}

if (import.meta.main) {
  const { values } = parseArgs({ options: { local: { type: "boolean" } } });
  const binding = values.local
    ? await verifyLocalBuiltResource()
    : await verifyBuiltResource(fetch, undefined, undefined, true);
  console.log(
    `Verified built resource binding: ${binding.resourceBaseUrl} (${binding.manifestSha256})`,
  );
}
