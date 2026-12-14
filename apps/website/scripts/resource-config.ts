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
import { developmentResources } from "@loomix/resources/environment";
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
  const local =
    mode === "development"
      ? developmentResources(path.join(repository, ".env")) === "local"
      : mode === "test" || mode === "local-resources";
  if (!local) return remoteResourceConfig(root);
  return localResourceConfig(repository);
}

export function localResourceConfig(repository: string = repoRoot) {
  const directory = path.resolve(repository, defaultLocalResourcesPath);
  const installed = installedResources(directory);
  return {
    source: "local" as const,
    ...installed,
    ...(installed.packageId && { resourceRoot: directory }),
  };
}

function remoteResourceConfig(root: string): Extract<ResourceConfig, { source: "remote" }> {
  const binding = parseResourceAddressConfig(
    JSON.parse(readFileSync(resourceAddressConfigPath(root), "utf8")),
  );
  return { source: "remote", ...binding };
}

export function requireRemoteResources(config: ResourceConfig): PublishedResourceBinding {
  if (config.source === "local") {
    throw new Error("部署需要已发布的远程资源版本");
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

export function bindingFromManifest(
  manifest: WebsiteResourceManifest,
  publishedAt?: string,
): ResourceBinding {
  return {
    formatVersion: manifest.formatVersion,
    locale: manifest.locale,
    gameVersion: manifest.source.gameVersion,
    dataRevision: manifest.source.dataRevision,
    resourceRevision: manifest.source.resourceRevision,
    ...(publishedAt && { publishedAt }),
    omnidexShardStarts: omnidexShardStarts(manifest.views.files),
  };
}

export function verifyResourceVersion(
  binding: PublishedAddress,
  manifest: WebsiteResourceManifest,
  publishedAt?: string,
) {
  const expected = bindingFromManifest(manifest);
  if (
    binding.formatVersion !== expected.formatVersion ||
    binding.locale !== expected.locale ||
    binding.gameVersion !== expected.gameVersion
  )
    throw new Error("网站构建与已发布资料的格式、语言或游戏版本不一致");
  if (
    binding.dataRevision !== expected.dataRevision ||
    binding.resourceRevision !== expected.resourceRevision
  )
    throw new Error("网站构建与已发布资料的修订号不一致");
  if (publishedAt && binding.publishedAt && binding.publishedAt !== publishedAt)
    throw new Error("网站构建与已发布资料的发布时间不一致");
  if (!isDeepStrictEqual(binding.omnidexShardStarts, expected.omnidexShardStarts))
    throw new Error("网站构建与已发布资料的万象收藏分片索引不一致");
}
