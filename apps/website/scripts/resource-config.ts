import { installedResources } from "@loomix/resources/website-resources";
import {
  omnidexShardStarts,
  WEBSITE_RESOURCE_MANIFEST_FILE,
  translatedWebsiteLocales,
  WebsiteResourceManifestSchema,
  type WebsiteResourceManifest,
} from "@loomix/schema/website-resources";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { isDeepStrictEqual } from "node:util";
import { loadEnv } from "vite-plus";
import { parseReleaseBase } from "@loomix/resources/release";
import {
  parseResourceAddressConfig,
  resourceAddressConfigPath,
  type PublishedAddress,
  type PublishedResourceBinding,
  type ResourceBinding,
} from "./resource-address-config.ts";

export const websiteRoot = fileURLToPath(new URL("../", import.meta.url));
export const repoRoot = path.resolve(websiteRoot, "../..");
export const defaultLocalResourcesPath = "resources/website";
export type ResourceConfig =
  | {
      source: "local";
      directory: string;
      resourceBaseUrl: string;
      packageId?: string;
      resourceRoot?: string;
    }
  | ({ source: "remote" } & PublishedResourceBinding);

export function resolveResourceConfig(mode: string, root: string = websiteRoot): ResourceConfig {
  const repository = path.resolve(root, "../..");
  const env = loadEnv(mode, repository, "VITE_");
  let value = env.VITE_RESOURCE_BASE_URL;
  if (value === undefined) {
    if (mode === "development" || mode === "test") {
      value = defaultLocalResourcesPath;
    } else {
      return remoteResourceConfig(root);
    }
  }
  if (/^https:\/\//i.test(value)) {
    const resourceBaseUrl = parseReleaseBase(value).href;
    const config = remoteResourceConfig(root);
    if (config.resourceBaseUrl !== resourceBaseUrl)
      throw new Error("远程资源覆盖值须与 resource-address.json 的派生资料绑定一致");
    return config;
  }
  if (
    !value.trim() ||
    value !== value.trim() ||
    value.includes("\0") ||
    path.posix.isAbsolute(value) ||
    path.win32.isAbsolute(value) ||
    /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(value)
  ) {
    throw new Error(
      "Resource base must be a repository-relative directory or an HTTPS release URL.",
    );
  }
  const directory = path.resolve(repository, value);
  const installed = installedResources(directory);
  return { source: "local", ...installed, ...(installed.packageId && { resourceRoot: directory }) };
}

function remoteResourceConfig(root: string): Extract<ResourceConfig, { source: "remote" }> {
  const binding = parseResourceAddressConfig(
    JSON.parse(readFileSync(resourceAddressConfigPath(root), "utf8")),
  );
  return { source: "remote", ...binding };
}

export function requireRemoteResources(config: ResourceConfig): PublishedResourceBinding {
  if (config.source === "local") {
    throw new Error(
      "Deployment requires a published remote resource release. Unset the local VITE_RESOURCE_BASE_URL override or select an HTTPS release URL.",
    );
  }
  const { source: _source, ...binding } = config;
  return binding;
}

export function localResourceManifest(directory: string) {
  const file = path.join(directory, WEBSITE_RESOURCE_MANIFEST_FILE);
  if (!existsSync(file)) throw new Error(`缺少本地网站资源清单，请先安装资源包：${file}`);
  const manifest = WebsiteResourceManifestSchema.parse(JSON.parse(readFileSync(file, "utf8")));
  if (!translatedWebsiteLocales.every((locale) => manifest.languages[locale]))
    throw new Error("请重新打包并安装包含全部语言的网站资源");
  return manifest;
}

export function localResourceBinding(directory: string): ResourceBinding {
  return bindingFromManifest(localResourceManifest(directory));
}

export function bindingFromManifest(manifest: WebsiteResourceManifest): ResourceBinding {
  return {
    formatVersion: manifest.formatVersion,
    locale: manifest.locale,
    gameVersion: manifest.source.gameVersion,
    omnidexShardStarts: omnidexShardStarts(manifest.views.files),
  };
}

export function verifyResourceVersion(
  binding: PublishedAddress,
  manifest: WebsiteResourceManifest,
) {
  const expected = bindingFromManifest(manifest);
  if (
    binding.formatVersion !== expected.formatVersion ||
    binding.locale !== expected.locale ||
    binding.gameVersion !== expected.gameVersion
  )
    throw new Error("网站构建与已发布资料的格式、语言或游戏版本不一致");
  if (!isDeepStrictEqual(binding.omnidexShardStarts, expected.omnidexShardStarts))
    throw new Error("网站构建与已发布资料的万象收藏分片索引不一致");
}
